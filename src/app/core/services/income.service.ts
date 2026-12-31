import { computed, inject, Injectable } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { StateChanges } from '../models/app-state.model';
import { FinancialEntryType, FinancialFrequency, InstallmentUpdateScope } from '../models/financial.types';
import { Income } from '../models/income.model';
import { IncomeInstallment } from '../models/income-installment.model';
import { IncomeInstallmentView } from '../models/view-models';
import { AppStore } from '../repositories/app-store';
import { isOverdue } from '../utils/date.utils';
import { importedCategoryId, learnedSiblings } from '../utils/category-rules';

export interface CreateIncomePayload {
  name: string;
  category_id: string;
  type: FinancialEntryType;
  total_amount: number;
  first_due_date: string;
  installment_count: number;
  frequency: FinancialFrequency | null;
  /** Só para fixas: último vencimento (inclusive). Sem data → 24 ocorrências. */
  end_date?: string | null;
  notes: string | null;
  holder_id: string | null;
}

export interface UpdateIncomePayload {
  name?: string;
  category_id?: string;
  type?: FinancialEntryType;
  frequency?: FinancialFrequency | null;
  notes?: string | null;
  holder_id?: string | null;
}

export interface UpdateIncomeInstallmentPayload {
  amount?: number;
  due_date?: string;
  payment_date?: string | null;
  bank_id?: string | null;
  status?: IncomeInstallment['status'];
}

@Injectable({ providedIn: 'root' })
export class IncomeService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly incomes = computed(() => this.store.incomes());
  readonly installmentViews = computed(() => this.buildViews());

  getIncomes(): Observable<Income[]> {
    return of(this.store.incomes().filter((item) => item.active));
  }

  getIncomeById(id: string): Observable<Income | undefined> {
    return of(this.store.incomes().find((item) => item.id === id));
  }

  getInstallmentViews(): Observable<IncomeInstallmentView[]> {
    return of(this.buildViews());
  }

  createIncome(payload: CreateIncomePayload): Observable<Income> {
    return this.api
      .post<{ income: Income; installments: IncomeInstallment[] }>('/incomes', {
        ...payload,
        name: payload.name.trim(),
      })
      .pipe(
        tap((r) => this.store.apply({ incomes: [r.income], income_installments: r.installments })),
        map((r) => r.income),
      );
  }

  /** Muda até quando vai uma receita fixa (pendentes depois da data somem; as que faltam são criadas). */
  setEndDate(id: string, endDate: string): Observable<void> {
    return this.api.put<StateChanges>(`/incomes/${id}/end-date`, { end_date: endDate }).pipe(
      tap((changes) => this.store.apply(changes)),
      map(() => undefined),
    );
  }

  updateIncome(id: string, payload: UpdateIncomePayload): Observable<Income> {
    const before = this.store.rawState().incomes.find((i) => i.id === id);
    return this.api.patch<Income>(`/incomes/${id}`, { ...payload, name: payload.name?.trim() }).pipe(
      tap((income) => {
        const s = this.store.rawState();
        const siblings = learnedSiblings(s.incomes, before, income, importedCategoryId(s.categories, 'income'));
        this.store.apply({ incomes: [income, ...siblings] });
      }),
    );
  }

  deleteIncome(id: string): Observable<void> {
    return this.api.delete<StateChanges>(`/incomes/${id}`).pipe(
      tap((changes) => this.store.apply(changes)),
      map(() => undefined),
    );
  }

  updateInstallment(
    installmentId: string,
    payload: UpdateIncomeInstallmentPayload,
    scope: InstallmentUpdateScope,
  ): Observable<IncomeInstallment> {
    const body = { ...payload };
    delete body.payment_date; // a data de pagamento é definida pela API ao liquidar
    return this.api
      .patch<StateChanges>(`/incomes/installments/${installmentId}`, { ...body, scope })
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  markInstallmentAsReceived(
    installmentId: string,
    paymentDate: string,
    bankId: string,
  ): Observable<IncomeInstallment> {
    return this.api
      .post<StateChanges>(`/incomes/installments/${installmentId}/receive`, { payment_date: paymentDate, bank_id: bankId })
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  revertInstallment(installmentId: string): Observable<IncomeInstallment> {
    return this.api
      .post<StateChanges>(`/incomes/installments/${installmentId}/reverse`)
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  cancelInstallment(installmentId: string): Observable<IncomeInstallment> {
    return this.api
      .post<StateChanges>(`/incomes/installments/${installmentId}/cancel`)
      .pipe(map((changes) => this.applyAndFind(changes, installmentId)));
  }

  getViewsByIncomeId(incomeId: string): IncomeInstallmentView[] {
    // Detalhe de um lançamento: enxerga tudo, mesmo fora do filtro de pessoa.
    return this.buildViews(true, this.store.rawState()).filter((view) => view.income.id === incomeId);
  }

  private applyAndFind(changes: StateChanges, installmentId: string): IncomeInstallment {
    this.store.apply(changes);
    return this.store.incomeInstallments().find((item) => item.id === installmentId)!;
  }

  private buildViews(includeInactive = false, state = this.store.state()): IncomeInstallmentView[] {
    const incomes = new Map(state.incomes.map((i) => [i.id, i]));
    const categories = new Map(state.categories.map((c) => [c.id, c]));
    const banks = new Map(state.banks.map((b) => [b.id, b]));
    return state.income_installments
      .map((installment) => {
        const income = incomes.get(installment.income_id);
        if (!income || (!income.active && !includeInactive)) {
          return null;
        }
        return {
          installment,
          income,
          category: categories.get(income.category_id) ?? null,
          bank: installment.bank_id ? (banks.get(installment.bank_id) ?? null) : null,
          overdue: isOverdue(installment.due_date, installment.status),
        };
      })
      .filter((item): item is IncomeInstallmentView => item !== null)
      .sort((a, b) => a.installment.due_date.localeCompare(b.installment.due_date));
  }
}
