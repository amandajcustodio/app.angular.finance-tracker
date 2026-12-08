import { Injectable, computed, signal } from '@angular/core';
import { AppState, StateChanges } from '../models/app-state.model';

const EMPTY: AppState = {
  banks: [],
  categories: [],
  credit_cards: [],
  expenses: [],
  expense_installments: [],
  incomes: [],
  income_installments: [],
  bank_transactions: [],
};

interface Keyed {
  id: string;
}

function upsert<T extends Keyed>(list: T[], items: T[] | undefined): T[] {
  if (!items?.length) {
    return list;
  }
  const byId = new Map(list.map((item) => [item.id, item]));
  for (const item of items) {
    byId.set(item.id, item);
  }
  return [...byId.values()];
}

/**
 * Estado do usuário logado, carregado da API e mantido SOMENTE em memória.
 * Nada financeiro é gravado no navegador: ao sair ou fechar o app, tudo some daqui.
 */
@Injectable({ providedIn: 'root' })
export class AppStore {
  private readonly stateSignal = signal<AppState>(EMPTY);
  readonly loaded = signal(false);

  readonly state = this.stateSignal.asReadonly();
  readonly banks = computed(() => this.stateSignal().banks);
  readonly categories = computed(() => this.stateSignal().categories);
  readonly creditCards = computed(() => this.stateSignal().credit_cards);
  readonly expenses = computed(() => this.stateSignal().expenses);
  readonly expenseInstallments = computed(() => this.stateSignal().expense_installments);
  readonly incomes = computed(() => this.stateSignal().incomes);
  readonly incomeInstallments = computed(() => this.stateSignal().income_installments);
  readonly bankTransactions = computed(() => this.stateSignal().bank_transactions);

  setState(state: AppState): void {
    this.stateSignal.set({ ...EMPTY, ...state });
    this.loaded.set(true);
  }

  /** Aplica o conjunto de alterações devolvido pela API (upsert por id). */
  apply(changes: StateChanges): void {
    this.stateSignal.update((s) => {
      const removed = new Set(changes.removed_transaction_ids ?? []);
      return {
        banks: upsert(s.banks, changes.banks),
        categories: upsert(s.categories, changes.categories),
        credit_cards: upsert(s.credit_cards, changes.credit_cards),
        expenses: upsert(s.expenses, changes.expenses),
        expense_installments: upsert(s.expense_installments, changes.expense_installments),
        incomes: upsert(s.incomes, changes.incomes),
        income_installments: upsert(s.income_installments, changes.income_installments),
        bank_transactions: upsert(s.bank_transactions, changes.bank_transactions).filter(
          (t) => !removed.has(t.id),
        ),
      };
    });
  }

  clear(): void {
    this.stateSignal.set(EMPTY);
    this.loaded.set(false);
  }
}
