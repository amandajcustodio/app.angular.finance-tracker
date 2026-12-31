import { computed, inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { StateChanges } from '../models/app-state.model';
import { Expense } from '../models/expense.model';
import { ExpenseInstallment } from '../models/expense-installment.model';
import { FinancialEntryType, FinancialFrequency, InstallmentUpdateScope } from '../models/financial.types';
import { ExpenseInstallmentView } from '../models/view-models';
import { AppStore } from '../repositories/app-store';
import { isOverdue } from '../utils/date.utils';
import { importedCategoryId, learnedSiblings } from '../utils/category-rules';

export interface CreateExpensePayload {
  name: string;
  category_id: string;
  type: FinancialEntryType;
  total_amount: number;
  first_due_date: string;
  installment_count: number;
  frequency: FinancialFrequency | null;
  /** Só para fixas: último vencimento (inclusive). Sem data → 24 ocorrências. */
  end_date?: string | null;
  credit_card_id: string | null;
  notes: string | null;
  holder_id: string | null;
  event_id: string | null;
}

export interface UpdateExpensePayload {
  name?: string;
  category_id?: string;
  type?: FinancialEntryType;
  credit_card_id?: string | null;
  frequency?: FinancialFrequency | null;
  notes?: string | null;
  holder_id?: string | null;
  event_id?: string | null;
}

export interface UpdateInstallmentPayload {
  amount?: number;
  due_date?: string;
  payment_date?: string | null;
  bank_id?: string | null;
  status?: ExpenseInstallment['status'];
}

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly expenses = computed(() => this.store.expenses());
  readonly installmentViews = computed(() => this.buildViews());

  getExpenses(): Observable<Expense[]> {
    return of(this.store.expenses().filter((item) => item.active));
  }

  getExpenseById(id: string): Observable<Expense | undefined> {
    return of(this.store.expenses().find((item) => item.id === id));
  }

  getInstallmentViews(): Observable<ExpenseInstallmentView[]> {
    return of(this.buildViews());
  }

  createExpense(payload: CreateExpensePayload): Observable<Expense> {
    return this.api
      .post<{ expense: Expense; installments: ExpenseInstallment[] }>('/expenses', {
        ...payload,
        name: payload.name.trim(),
      })
      .pipe(
        tap((r) => this.store.apply({ expenses: [r.expense], expense_installments: r.installments })),
        map((r) => r.expense),
      );
  }

  /** Muda até quando vai uma despesa fixa (pendentes depois da data somem; as que faltam são criadas). */
  setEndDate(id: string, endDate: string): Observable<void> {
    return this.api.put<StateChanges>(`/expenses/${id}/end-date`, { end_date: endDate }).pipe(
      tap((changes) => this.store.apply(changes)),
      map(() => undefined),
    );
  }

  updateExpense(id: string, payload: UpdateExpensePayload): Observable<Expense> {
    const before = this.store.rawState().expenses.find((e) => e.id === id);
    return this.api.patch<Expense>(`/expenses/${id}`, { ...payload, name: payload.name?.trim() }).pipe(
      tap((expense) => {
        const s = this.store.rawState();
        const siblings = learnedSiblings(s.expenses, before, expense, importedCategoryId(s.categories, 'expense'));
        this.store.apply({ expenses: [expense, ...siblings] });
      }),
    );
  }

  /** Exclusão lógica: a despesa some das listas e as parcelas pendentes são canceladas. */
  deleteExpense(id: string): Observable<void> {
    return this.api.delete<StateChanges>(`/expenses/${id}`).pipe(
      tap((changes) => this.store.apply(changes)),
      map(() => undefined),
    );
  }

  updateInstallment(
    installmentId: string,
    payload: UpdateInstallmentPayload,
    scope: InstallmentUpdateScope,
  ): Observable<ExpenseInstallment> {
    const body = { ...payload };
    delete body.payment_date; // a data de pagamento é definida pela API ao liquidar
    return this.api
      .patch<StateChanges>(`/expenses/installments/${installmentId}`, { ...body, scope })
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  markInstallmentAsPaid(installmentId: string, paymentDate: string, bankId: string): Observable<ExpenseInstallment> {
    return this.api
      .post<StateChanges>(`/expenses/installments/${installmentId}/pay`, { payment_date: paymentDate, bank_id: bankId })
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  /** Desfaz um pagamento: a parcela volta a pendente e o saldo do banco é restaurado. */
  revertInstallment(installmentId: string): Observable<ExpenseInstallment> {
    return this.api
      .post<StateChanges>(`/expenses/installments/${installmentId}/reverse`)
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  cancelInstallment(installmentId: string): Observable<ExpenseInstallment> {
    return this.api
      .post<StateChanges>(`/expenses/installments/${installmentId}/cancel`)
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  getViewsByExpenseId(expenseId: string): ExpenseInstallmentView[] {
    // Detalhe de um lançamento: enxerga tudo, mesmo fora do filtro de pessoa.
    return this.buildViews(true, this.store.rawState()).filter((view) => view.expense.id === expenseId);
  }

  private applyAndFind(changes: StateChanges, installmentId: string): ExpenseInstallment {
    this.store.apply(changes);
    return this.store.expenseInstallments().find((item) => item.id === installmentId)!;
  }

  private buildViews(includeInactive = false, state = this.store.state()): ExpenseInstallmentView[] {
    const expenses = new Map(state.expenses.map((e) => [e.id, e]));
    const categories = new Map(state.categories.map((c) => [c.id, c]));
    const cards = new Map(state.credit_cards.map((c) => [c.id, c]));
    const banks = new Map(state.banks.map((b) => [b.id, b]));
    return state.expense_installments
      .map((installment) => {
        const expense = expenses.get(installment.expense_id);
        if (!expense || (!expense.active && !includeInactive)) {
          return null;
        }
        return {
          installment,
          expense,
          category: categories.get(expense.category_id) ?? null,
          creditCard: expense.credit_card_id ? (cards.get(expense.credit_card_id) ?? null) : null,
          bank: installment.bank_id ? (banks.get(installment.bank_id) ?? null) : null,
          overdue: isOverdue(installment.due_date, installment.status),
        };
      })
      .filter((item): item is ExpenseInstallmentView => item !== null)
      .sort((a, b) => a.installment.due_date.localeCompare(b.installment.due_date));
  }
}
