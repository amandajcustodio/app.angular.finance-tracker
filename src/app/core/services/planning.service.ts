import { computed, inject, Injectable, signal } from '@angular/core';
import { AppStore } from '../repositories/app-store';
import { todayIsoDate } from '../utils/date.utils';
import { addMoney, subtractMoney } from '../utils/money.utils';
import { monthStart } from '../utils/planning.utils';
import { expectedRecurringIncome, manualPendingKeys, recurringIncomeSources } from '../utils/income-forecast';
import { BankService } from './bank.service';
import { InvestmentService } from './investment.service';

export interface ForecastMonth {
  /** AAAA-MM-01 */
  key: string;
  opening: number;
  incomes: number;
  /** Parte de `incomes` estimada a partir das receitas recorrentes importadas (ex.: salário). */
  estimated: number;
  /** Despesas pendentes que não são de eventos (inclui faturas de cartão). */
  expenses: number;
  /** Despesas pendentes ligadas a eventos. */
  events: number;
  /** Aportes planejados nas metas. */
  goals: number;
  closing: number;
}

export const FORECAST_MONTHS = 12;

/**
 * Previsão de saldo mês a mês: parte do saldo atual das contas e aplica o que está
 * pendente (receitas, despesas, gastos de eventos e compras no cartão, que são despesas
 * com vencimento na fatura), as receitas recorrentes estimadas (ex.: salário importado do banco)
 * e, opcionalmente, os aportes mensais planejados nas metas.
 * Pendências atrasadas entram no mês atual. Segue o filtro de pessoa da barra superior.
 */
@Injectable({ providedIn: 'root' })
export class PlanningService {
  private readonly store = inject(AppStore);
  private readonly banks = inject(BankService);
  private readonly investments = inject(InvestmentService);

  /** Descontar da previsão os aportes planejados nas metas. */
  readonly includeGoals = signal(true);

  readonly forecast = computed<ForecastMonth[]>(() => {
    const today = todayIsoDate();
    const state = this.store.state();
    const activeExpenses = new Map(state.expenses.filter((e) => e.active).map((e) => [e.id, e]));
    const activeIncomes = new Set(state.incomes.filter((i) => i.active).map((i) => i.id));
    const pendingExpenses = state.expense_installments.filter(
      (p) => p.status === 'pending' && activeExpenses.has(p.expense_id),
    );
    const pendingIncomes = state.income_installments.filter(
      (p) => p.status === 'pending' && activeIncomes.has(p.income_id),
    );
    const sources = recurringIncomeSources(state, today);
    const manual = manualPendingKeys(state);
    const goals = this.includeGoals()
      ? this.investments.goalProgress().filter((g) => g.missing > 0 && (g.goal.monthly_contribution ?? 0) > 0)
      : [];

    const months: ForecastMonth[] = [];
    let opening = this.banks.totalBalance();
    for (let i = 0; i < FORECAST_MONTHS; i++) {
      const key = monthStart(today, i);
      const next = monthStart(today, i + 1);
      // Mês atual também recebe o que ficou para trás (atrasado).
      const inMonth = (due: string) => (i === 0 ? due < next : due >= key && due < next);
      const estimated = expectedRecurringIncome(sources, key.slice(0, 7), today, manual);
      const incomes = pendingIncomes
        .filter((p) => inMonth(p.due_date))
        .reduce((s, p) => addMoney(s, p.amount), estimated);
      let expenses = 0;
      let events = 0;
      for (const p of pendingExpenses) {
        if (!inMonth(p.due_date)) continue;
        if (activeExpenses.get(p.expense_id)?.event_id) events = addMoney(events, p.amount);
        else expenses = addMoney(expenses, p.amount);
      }
      const goalTotal = goals
        .filter((g) => g.monthsToReach === null || i < g.monthsToReach)
        .reduce((s, g) => addMoney(s, g.goal.monthly_contribution ?? 0), 0);
      const closing = subtractMoney(addMoney(opening, incomes), addMoney(addMoney(expenses, events), goalTotal));
      months.push({ key, opening, incomes, estimated, expenses, events, goals: goalTotal, closing });
      opening = closing;
    }
    return months;
  });

  /** Primeiro mês em que o saldo previsto fica negativo. */
  readonly firstNegative = computed(() => this.forecast().find((m) => m.closing < 0) ?? null);
}
