import { Injectable, computed, signal } from '@angular/core';
import { STORAGE_KEYS } from '../constants/app.constants';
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
  investments: [],
  investment_movements: [],
  investment_valuations: [],
  investment_goals: [],
  investment_targets: [],
  holders: [],
  events: [],
};

/** 'all' = todos · 'joint' = só registros sem pessoa · id = só os daquela pessoa. */
export type HolderFilter = 'all' | 'joint' | (string & {});

const FILTER_KEY = STORAGE_KEYS.holderFilter;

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

function without<T extends Keyed>(list: T[], ids: string[] | undefined): T[] {
  if (!ids?.length) {
    return list;
  }
  const removed = new Set(ids);
  return list.filter((item) => !removed.has(item.id));
}

function readFilter(): HolderFilter {
  try {
    return localStorage.getItem(FILTER_KEY) || 'all';
  } catch {
    return 'all';
  }
}

/** Aplica o filtro de pessoa: os registros "filhos" seguem o registro a que pertencem. */
function filterByHolder(s: AppState, matches: (holderId: string | null) => boolean): AppState {
  const banks = s.banks.filter((b) => matches(b.holder_id ?? null));
  const expenses = s.expenses.filter((e) => matches(e.holder_id ?? null));
  const incomes = s.incomes.filter((i) => matches(i.holder_id ?? null));
  const investments = s.investments.filter((i) => matches(i.holder_id ?? null));
  const bankIds = new Set(banks.map((b) => b.id));
  const expenseIds = new Set(expenses.map((e) => e.id));
  const incomeIds = new Set(incomes.map((i) => i.id));
  const investmentIds = new Set(investments.map((i) => i.id));
  return {
    ...s,
    banks,
    credit_cards: s.credit_cards.filter((c) => matches(c.holder_id ?? null)),
    expenses,
    expense_installments: s.expense_installments.filter((p) => expenseIds.has(p.expense_id)),
    incomes,
    income_installments: s.income_installments.filter((p) => incomeIds.has(p.income_id)),
    bank_transactions: s.bank_transactions.filter((t) => bankIds.has(t.bank_id)),
    investments,
    investment_movements: s.investment_movements.filter((m) => investmentIds.has(m.investment_id)),
    investment_valuations: s.investment_valuations.filter((v) => investmentIds.has(v.investment_id)),
  };
}

/**
 * Estado do usuário logado, carregado da API e mantido SOMENTE em memória.
 * Nada financeiro é gravado no navegador: ao sair ou fechar o app, tudo some daqui
 * (só a preferência do filtro de pessoa fica salva).
 *
 * `state` e os getters já vêm filtrados pela pessoa escolhida na barra superior;
 * `rawState` traz tudo, para telas que precisam enxergar a família inteira.
 */
@Injectable({ providedIn: 'root' })
export class AppStore {
  private readonly stateSignal = signal<AppState>(EMPTY);
  private readonly filterSignal = signal<HolderFilter>(readFilter());
  readonly loaded = signal(false);

  readonly rawState = this.stateSignal.asReadonly();
  readonly holders = computed(() =>
    [...this.stateSignal().holders].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
  );
  readonly events = computed(() => this.stateSignal().events);

  /** Filtro efetivo: volta a "todos" se a pessoa salva não existir mais. */
  readonly holderFilter = computed<HolderFilter>(() => {
    const f = this.filterSignal();
    if (f === 'all' || f === 'joint') {
      return f;
    }
    return this.stateSignal().holders.some((h) => h.id === f) ? f : 'all';
  });

  readonly state = computed<AppState>(() => {
    const s = this.stateSignal();
    const f = this.holderFilter();
    if (f === 'all') {
      return s;
    }
    return filterByHolder(s, f === 'joint' ? (id) => !id : (id) => id === f);
  });

  readonly banks = computed(() => this.state().banks);
  readonly categories = computed(() => this.state().categories);
  readonly creditCards = computed(() => this.state().credit_cards);
  readonly expenses = computed(() => this.state().expenses);
  readonly expenseInstallments = computed(() => this.state().expense_installments);
  readonly incomes = computed(() => this.state().incomes);
  readonly incomeInstallments = computed(() => this.state().income_installments);
  readonly bankTransactions = computed(() => this.state().bank_transactions);
  readonly investments = computed(() => this.state().investments);
  readonly investmentMovements = computed(() => this.state().investment_movements);
  readonly investmentValuations = computed(() => this.state().investment_valuations);
  readonly investmentGoals = computed(() => this.state().investment_goals);
  readonly investmentTargets = computed(() => this.state().investment_targets);

  /** Pessoa sugerida para novos registros: a do filtro, se houver uma escolhida. */
  readonly defaultHolderId = computed(() => {
    const f = this.holderFilter();
    return f === 'all' || f === 'joint' ? null : f;
  });

  setHolderFilter(value: HolderFilter): void {
    this.filterSignal.set(value);
    try {
      localStorage.setItem(FILTER_KEY, value);
    } catch {
      // modo privado: o filtro só vale nesta sessão
    }
  }

  holderName(id: string | null | undefined): string {
    if (!id) {
      return 'Conjunta';
    }
    return this.stateSignal().holders.find((h) => h.id === id)?.name ?? 'Conjunta';
  }

  setState(state: AppState): void {
    this.stateSignal.set({ ...EMPTY, ...state });
    this.loaded.set(true);
  }

  /** Aplica o conjunto de alterações devolvido pela API (upsert por id). */
  apply(changes: StateChanges): void {
    this.stateSignal.update((s) => ({
      banks: upsert(s.banks, changes.banks),
      categories: upsert(s.categories, changes.categories),
      credit_cards: upsert(s.credit_cards, changes.credit_cards),
      expenses: upsert(s.expenses, changes.expenses),
      expense_installments: without(
        upsert(s.expense_installments, changes.expense_installments),
        changes.removed_expense_installment_ids,
      ),
      incomes: upsert(s.incomes, changes.incomes),
      income_installments: without(
        upsert(s.income_installments, changes.income_installments),
        changes.removed_income_installment_ids,
      ),
      bank_transactions: without(upsert(s.bank_transactions, changes.bank_transactions), changes.removed_transaction_ids),
      investments: upsert(s.investments, changes.investments),
      investment_movements: without(
        upsert(s.investment_movements, changes.investment_movements),
        changes.removed_investment_movement_ids,
      ),
      investment_valuations: upsert(s.investment_valuations, changes.investment_valuations),
      investment_goals: upsert(s.investment_goals, changes.investment_goals),
      investment_targets: changes.investment_targets ?? s.investment_targets,
      holders: without(upsert(s.holders, changes.holders), changes.removed_holder_ids),
      events: without(upsert(s.events, changes.events), changes.removed_event_ids),
    }));
  }

  clear(): void {
    this.stateSignal.set(EMPTY);
    this.loaded.set(false);
  }
}
