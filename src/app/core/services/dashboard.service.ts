import { computed, inject, Injectable, signal } from '@angular/core';
import { addMonthsKeepingDay, endOfMonth, fromJsDate, isDateInRange, startOfMonth, todayDate, todayIsoDate } from '../utils/date.utils';
import {
  expectedRecurringIncome,
  manualPendingKeys,
  recurringIncomeSources,
  shiftMonth,
} from '../utils/income-forecast';
import { addMoney, subtractMoney } from '../utils/money.utils';
import { BankService } from './bank.service';
import { ExpenseService } from './expense.service';
import { IncomeService } from './income.service';
import { UpcomingDueItem } from '../models/view-models';
import { AppStore } from '../repositories/app-store';

export interface HolderTotals {
  id: string | null;
  name: string;
  balance: number;
  pendingIncome: number;
  pendingExpenses: number;
  projected: number;
}

export type PeriodPreset =
  | 'this_month'
  | 'last_month'
  | 'next_month'
  | '3_months'
  | '6_months'
  | '12_months'
  | 'custom';

export interface DateRange {
  start: string;
  end: string;
}

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  this_month: 'Este mês',
  last_month: 'Mês passado',
  next_month: 'Próximo mês',
  '3_months': '3 meses',
  '6_months': '6 meses',
  '12_months': '12 meses',
  custom: 'Personalizado',
};

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly banks = inject(BankService);
  private readonly expenses = inject(ExpenseService);
  private readonly incomes = inject(IncomeService);
  private readonly store = inject(AppStore);

  readonly preset = signal<PeriodPreset>('this_month');
  readonly customRange = signal<DateRange | null>(null);

  readonly range = computed(() => this.resolveRange(this.preset(), this.customRange()));

  readonly currentBalance = computed(() => this.banks.totalBalance());

  /** Receitas recorrentes importadas (ex.: salário) que ainda devem entrar, por mês (AAAA-MM). */
  private readonly recurring = computed(() => {
    const state = this.store.state();
    const today = todayIsoDate();
    const sources = recurringIncomeSources(state, today);
    const manual = manualPendingKeys(state);
    return (month: string) => expectedRecurringIncome(sources, month, today, manual);
  });

  /** Estimativa de receitas recorrentes (ex.: salário) dentro do período. */
  readonly expectedRecurring = computed(() => {
    const { start, end } = this.range();
    const forMonth = this.recurring();
    return monthsBetween(start, end).reduce((sum, month) => addMoney(sum, forMonth(month)), 0);
  });

  readonly pendingIncome = computed(() =>
    addMoney(
      this.incomes
        .installmentViews()
        .filter(
          (view) =>
            view.installment.status === 'pending' &&
            isDateInRange(view.installment.due_date, this.range().start, this.range().end),
        )
        .reduce((sum, view) => addMoney(sum, view.installment.amount), 0),
      this.expectedRecurring(),
    ),
  );

  readonly pendingExpenses = computed(() =>
    this.expenses
      .installmentViews()
      .filter(
        (view) =>
          view.installment.status === 'pending' &&
          isDateInRange(view.installment.due_date, this.range().start, this.range().end),
      )
      .reduce((sum, view) => addMoney(sum, view.installment.amount), 0),
  );

  /**
   * Totais por pessoa e da conta conjunta no período (sempre sobre todos os dados,
   * independentemente do filtro da barra superior).
   */
  readonly byHolder = computed<HolderTotals[]>(() => {
    const s = this.store.rawState();
    const { start, end } = this.range();
    const holders = this.store.holders();
    if (!holders.length) {
      return [];
    }
    const expenseHolder = new Map(s.expenses.filter((e) => e.active).map((e) => [e.id, e.holder_id ?? null]));
    const incomeHolder = new Map(s.incomes.filter((i) => i.active).map((i) => [i.id, i.holder_id ?? null]));
    const today = todayIsoDate();
    const sources = recurringIncomeSources(s, today);
    const manual = manualPendingKeys(s);
    const months = monthsBetween(start, end);
    const keys: { id: string | null; name: string }[] = [...holders.map((h) => ({ id: h.id, name: h.name })), { id: null, name: 'Conjunta' }];
    return keys
      .map(({ id, name }) => {
        const balance = s.banks
          .filter((b) => b.active && (b.holder_id ?? null) === id)
          .reduce((sum, b) => addMoney(sum, b.current_balance), 0);
        const pendingIncomeBase = s.income_installments
          .filter(
            (p) =>
              p.status === 'pending' &&
              incomeHolder.has(p.income_id) &&
              incomeHolder.get(p.income_id) === id &&
              isDateInRange(p.due_date, start, end),
          )
          .reduce((sum, p) => addMoney(sum, p.amount), 0);
        const own = sources.filter((src) => src.holder_id === id);
        const expected = months.reduce((sum, m) => addMoney(sum, expectedRecurringIncome(own, m, today, manual)), 0);
        const pendingIncome = addMoney(pendingIncomeBase, expected);
        const pendingExpenses = s.expense_installments
          .filter(
            (p) =>
              p.status === 'pending' &&
              expenseHolder.has(p.expense_id) &&
              expenseHolder.get(p.expense_id) === id &&
              isDateInRange(p.due_date, start, end),
          )
          .reduce((sum, p) => addMoney(sum, p.amount), 0);
        return {
          id,
          name,
          balance,
          pendingIncome,
          pendingExpenses,
          projected: subtractMoney(addMoney(balance, pendingIncome), pendingExpenses),
        };
      })
      .filter((t) => t.id !== null || t.balance || t.pendingIncome || t.pendingExpenses);
  });

  readonly projectedBalance = computed(() =>
    subtractMoney(addMoney(this.currentBalance(), this.pendingIncome()), this.pendingExpenses()),
  );

  readonly upcoming = computed<UpcomingDueItem[]>(() => {
    const expenseItems: UpcomingDueItem[] = this.expenses
      .installmentViews()
      .filter((view) => view.installment.status === 'pending')
      .map((view) => ({
        kind: 'expense',
        id: view.installment.id,
        name: view.expense.name,
        categoryName: view.category?.name ?? '—',
        installmentLabel: `${view.installment.installment_number}/${view.expense.installment_count}`,
        due_date: view.installment.due_date,
        amount: view.installment.amount,
        status: view.overdue ? 'overdue' : view.installment.status,
        overdue: view.overdue,
      }));
    const incomeItems: UpcomingDueItem[] = this.incomes
      .installmentViews()
      .filter((view) => view.installment.status === 'pending')
      .map((view) => ({
        kind: 'income',
        id: view.installment.id,
        name: view.income.name,
        categoryName: view.category?.name ?? '—',
        installmentLabel: `${view.installment.installment_number}/${view.income.installment_count}`,
        due_date: view.installment.due_date,
        amount: view.installment.amount,
        status: view.overdue ? 'overdue' : view.installment.status,
        overdue: view.overdue,
      }));
    return [...expenseItems, ...incomeItems]
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 8);
  });

  readonly monthlySeries = computed(() => {
    const range = this.range();
    const months: { key: string; label: string; income: number; expense: number }[] = [];
    let cursor = range.start.slice(0, 7);
    const end = range.end.slice(0, 7);
    while (cursor <= end) {
      const [year, month] = cursor.split('-').map(Number);
      const start = `${cursor}-01`;
      const finish = endOfMonth({ year, month, day: 1 });
      const income = this.incomes
        .installmentViews()
        .filter(
          (view) =>
            view.installment.status !== 'canceled' &&
            isDateInRange(view.installment.due_date, start, finish),
        )
        .reduce((sum, view) => addMoney(sum, view.installment.amount), this.recurring()(cursor));
      const expense = this.expenses
        .installmentViews()
        .filter(
          (view) =>
            view.installment.status !== 'canceled' &&
            isDateInRange(view.installment.due_date, start, finish),
        )
        .reduce((sum, view) => addMoney(sum, view.installment.amount), 0);
      months.push({
        key: cursor,
        label: monthLabel(month),
        income,
        expense,
      });
      cursor = addMonthsKeepingDay(start, 1).slice(0, 7);
    }
    return months;
  });

  readonly expensesByCategory = computed(() => {
    const range = this.range();
    const map = new Map<string, number>();
    for (const view of this.expenses.installmentViews()) {
      if (view.installment.status === 'canceled') {
        continue;
      }
      if (!isDateInRange(view.installment.due_date, range.start, range.end)) {
        continue;
      }
      const name = view.category?.name ?? 'Outros';
      map.set(name, addMoney(map.get(name) ?? 0, view.installment.amount));
    }
    return [...map.entries()].map(([label, value]) => ({ label, value }));
  });

  readonly balanceFlow = computed(() => {
    const running = this.currentBalance();
    const pendingNet = subtractMoney(this.pendingIncome(), this.pendingExpenses());
    const series = this.monthlySeries();
    if (!series.length) {
      return [{ label: 'Hoje', value: running }];
    }
    const startValue = subtractMoney(running, pendingNet);
    return series.map((month, index) => {
      const value = addMoney(startValue, series.slice(0, index + 1).reduce((sum, item) => {
        return subtractMoney(addMoney(sum, item.income), item.expense);
      }, 0));
      return { label: month.label, value };
    });
  });

  resolveRange(preset: PeriodPreset, custom: DateRange | null): DateRange {
    const today = todayDate();
    if (preset === 'custom' && custom) {
      return custom;
    }
    if (preset === 'last_month') {
      const last = fromJsDate(new Date(today.year, today.month - 2, 1));
      return { start: startOfMonth(last), end: endOfMonth(last) };
    }
    if (preset === 'next_month') {
      const next = fromJsDate(new Date(today.year, today.month, 1));
      return { start: startOfMonth(next), end: endOfMonth(next) };
    }
    const start = startOfMonth(today);
    if (preset === 'this_month') {
      return { start, end: endOfMonth(today) };
    }
    const months = preset === '3_months' ? 2 : preset === '6_months' ? 5 : 11;
    return { start, end: endOfMonth(fromJsDate(new Date(today.year, today.month - 1 + months, 1))) };
  }
}

/** Meses (AAAA-MM) que o intervalo toca. */
function monthsBetween(start: string, end: string): string[] {
  const months: string[] = [];
  for (let m = start.slice(0, 7); m <= end.slice(0, 7); m = shiftMonth(m, 1)) months.push(m);
  return months;
}

function monthLabel(month: number): string {
  return ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][
    month - 1
  ];
}
