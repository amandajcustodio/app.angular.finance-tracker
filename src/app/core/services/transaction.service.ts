import { computed, inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { AppState } from '../models/app-state.model';
import { BankTransaction } from '../models/bank-transaction.model';
import { BankTransactionView } from '../models/view-models';
import { AppStore } from '../repositories/app-store';
import { INVESTMENT_MOVEMENT_LABELS } from '../utils/labels';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly store = inject(AppStore);

  readonly transactions = computed(() => this.store.bankTransactions());
  readonly views = computed(() => this.buildViews(this.store.state()));

  getTransactions(): Observable<BankTransaction[]> {
    return of(this.store.bankTransactions());
  }

  getViews(): Observable<BankTransactionView[]> {
    return of(this.views());
  }

  private buildViews(state: AppState): BankTransactionView[] {
    const banks = new Map(state.banks.map((b) => [b.id, b]));
    const expInst = new Map(state.expense_installments.map((i) => [i.id, i]));
    const incInst = new Map(state.income_installments.map((i) => [i.id, i]));
    const expenses = new Map(state.expenses.map((e) => [e.id, e]));
    const incomes = new Map(state.incomes.map((i) => [i.id, i]));
    const movements = new Map(state.investment_movements.map((m) => [m.id, m]));
    const investments = new Map(state.investments.map((i) => [i.id, i]));

    return [...state.bank_transactions]
      .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date))
      .map((transaction) => {
        let relatedName: string | null = null;
        if (transaction.expense_installment_id) {
          const inst = expInst.get(transaction.expense_installment_id);
          relatedName = (inst && expenses.get(inst.expense_id)?.name) ?? null;
        } else if (transaction.income_installment_id) {
          const inst = incInst.get(transaction.income_installment_id);
          relatedName = (inst && incomes.get(inst.income_id)?.name) ?? null;
        }
        const movement = transaction.investment_movement_id ? movements.get(transaction.investment_movement_id) : null;
        if (movement) {
          return {
            transaction,
            bank: banks.get(transaction.bank_id) ?? null,
            sourceLabel: `Investimento · ${INVESTMENT_MOVEMENT_LABELS[movement.type].toLowerCase()}`,
            relatedName: investments.get(movement.investment_id)?.name ?? null,
          };
        }
        const imported = transaction.source === 'pluggy';
        const base = transaction.type === 'expense' ? 'Despesa' : 'Receita';
        return {
          transaction,
          bank: banks.get(transaction.bank_id) ?? null,
          sourceLabel: imported && !relatedName ? `${base} · banco` : base,
          relatedName: relatedName ?? (imported ? transaction.description : null),
        };
      });
  }
}
