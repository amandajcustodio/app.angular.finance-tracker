import { computed, inject, Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { StateChanges } from '../models/app-state.model';
import {
  Investment,
  InvestmentGoal,
  InvestmentIndexer,
  InvestmentLiquidity,
  InvestmentMovementType,
  InvestmentRisk,
  InvestmentTarget,
  InvestmentType,
} from '../models/investment.model';
import { AppStore } from '../repositories/app-store';
import { daysBetween } from '../utils/investment.utils';
import { todayIsoDate } from '../utils/date.utils';
import { monthlyNeeded, monthlyRate, monthStart, monthsToReach, monthsUntil } from '../utils/planning.utils';

/** Dados descritivos (editáveis a qualquer momento). */
export interface InvestmentDetails {
  name: string;
  type: InvestmentType;
  bank_id: string | null;
  institution_name: string | null;
  goal_id: string | null;
  holder_id: string | null;
  start_date: string;
  maturity_date: string | null;
  indexer: InvestmentIndexer | null;
  rate: number | null;
  liquidity: InvestmentLiquidity | null;
  liquidity_days: number | null;
  risk: InvestmentRisk | null;
  tax_exempt: boolean;
  ticker: string | null;
  auto_quote: boolean;
  notes: string | null;
}

export interface CreateInvestmentPayload extends InvestmentDetails {
  invested_amount: number;
  current_value: number | null;
  quantity: number | null;
  /** Banco de onde sai o aporte inicial; null = não mexe em saldo (ex.: cripto). */
  debit_bank_id: string | null;
}

export interface MovementPayload {
  type: InvestmentMovementType;
  date: string;
  amount: number;
  quantity: number | null;
  bank_id: string | null;
  notes: string | null;
}

export interface GoalPayload {
  name: string;
  target_amount: number;
  target_date: string | null;
  saved_amount: number;
  monthly_contribution: number | null;
  expected_rate: number | null;
}

export interface InvestmentSummary {
  invested: number;
  current: number;
  profit: number;
  /** Rendimento em % sobre o valor aplicado (0 quando não há aplicação). */
  profitPercent: number;
  income: number;
}

export interface GoalProgress {
  goal: InvestmentGoal;
  /** Valor já guardado + valor atual dos investimentos vinculados. */
  current: number;
  /** Só a parte dos investimentos vinculados. */
  invested: number;
  percent: number;
  missing: number;
  /** Aporte mensal necessário para chegar lá no prazo (considerando a rentabilidade esperada). */
  monthlyNeeded: number | null;
  /** Meses até atingir no ritmo atual (aporte planejado + rentabilidade); null = não atinge. */
  monthsToReach: number | null;
  /** Mês previsto (AAAA-MM-01) em que a meta é atingida. */
  reachMonth: string | null;
  /** No ritmo atual chega antes do prazo? null = sem prazo. */
  onTrack: boolean | null;
  count: number;
}

export interface AllocationRow {
  type: InvestmentType;
  value: number;
  percent: number;
  target: number | null;
  /** Quanto falta (positivo) ou sobra (negativo) para chegar à alocação ideal. */
  gap: number | null;
}

export function summarize(items: Investment[]): InvestmentSummary {
  const invested = items.reduce((sum, item) => sum + item.invested_amount, 0);
  const current = items.reduce((sum, item) => sum + item.current_value, 0);
  const income = items.reduce((sum, item) => sum + item.total_income, 0);
  const profit = current - invested;
  return { invested, current, profit, profitPercent: invested ? (profit / invested) * 100 : 0, income };
}

type ChangesResponse = StateChanges & { updated?: number; errors?: string[] };

@Injectable({ providedIn: 'root' })
export class InvestmentService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly investments = computed(() => this.store.investments());
  readonly movements = computed(() => this.store.investmentMovements());
  readonly valuations = computed(() => this.store.investmentValuations());
  readonly goals = computed(() => this.store.investmentGoals().filter((goal) => goal.active));
  readonly targets = computed(() => this.store.investmentTargets());
  readonly active = computed(() => this.investments().filter((item) => item.active));
  readonly summary = computed(() => summarize(this.active()));
  readonly hasAutoQuote = computed(() => this.active().some((item) => item.auto_quote));

  /** Valor atual × alocação ideal por tipo (para rebalancear). */
  readonly allocation = computed<AllocationRow[]>(() => {
    const total = this.summary().current;
    const byType = new Map<InvestmentType, number>();
    for (const item of this.active()) {
      byType.set(item.type, (byType.get(item.type) ?? 0) + item.current_value);
    }
    const targets = new Map(this.targets().map((t) => [t.type, t.percent]));
    for (const type of targets.keys()) {
      if (!byType.has(type)) byType.set(type, 0);
    }
    return [...byType.entries()]
      .map(([type, value]) => {
        const target = targets.get(type) ?? null;
        return {
          type,
          value,
          percent: total ? (value / total) * 100 : 0,
          target,
          gap: target === null ? null : (total * target) / 100 - value,
        };
      })
      .sort((a, b) => b.value - a.value);
  });

  readonly goalProgress = computed<GoalProgress[]>(() => {
    const today = todayIsoDate();
    return this.goals().map((goal) => {
      const linked = this.active().filter((item) => item.goal_id === goal.id);
      const invested = linked.reduce((sum, item) => sum + item.current_value, 0);
      const current = invested + (goal.saved_amount ?? 0);
      const missing = Math.max(0, goal.target_amount - current);
      const rate = monthlyRate(goal.expected_rate);
      const monthly = goal.monthly_contribution ?? 0;
      let needed: number | null = null;
      if (goal.target_date && missing > 0) {
        needed = monthlyNeeded(current, goal.target_amount, rate, Math.max(1, monthsUntil(today, goal.target_date)));
      }
      const months = monthsToReach(current, goal.target_amount, monthly, rate);
      const reachMonth = months === null ? null : monthStart(today, months);
      return {
        goal,
        current,
        invested,
        percent: Math.min(100, (current / goal.target_amount) * 100),
        missing,
        monthlyNeeded: needed,
        monthsToReach: months,
        reachMonth,
        onTrack:
          !goal.target_date || missing <= 0
            ? null
            : reachMonth !== null && reachMonth <= monthStart(goal.target_date, 0),
        count: linked.length,
      };
    });
  });

  /** Aplicações ativas que vencem nos próximos `days` dias (mais próximas primeiro). */
  upcomingMaturities(days = 60): Investment[] {
    const today = todayIsoDate();
    return this.active()
      .filter((item) => item.maturity_date && item.maturity_date >= today && daysBetween(today, item.maturity_date) <= days)
      .sort((a, b) => a.maturity_date!.localeCompare(b.maturity_date!));
  }

  /** Evolução da carteira: soma, por dia, do último valor conhecido de cada aplicação. */
  readonly portfolioHistory = computed(() => {
    const byInvestment = new Map<string, { date: string; value: number; invested: number }[]>();
    for (const v of this.valuations()) {
      const list = byInvestment.get(v.investment_id) ?? [];
      list.push(v);
      byInvestment.set(v.investment_id, list);
    }
    const activeIds = new Set(this.active().map((i) => i.id));
    const dates = [...new Set(this.valuations().filter((v) => activeIds.has(v.investment_id)).map((v) => v.date))].sort();
    return dates.map((date) => {
      let value = 0;
      let invested = 0;
      for (const id of activeIds) {
        const points = byInvestment.get(id);
        if (!points) continue;
        const last = points.filter((p) => p.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0];
        if (last) {
          value += last.value;
          invested += last.invested;
        }
      }
      return { date, value, invested };
    });
  });

  private applied<T extends ChangesResponse>(request: Observable<T>): Observable<T> {
    return request.pipe(tap((changes) => this.store.apply(changes)));
  }

  create(payload: CreateInvestmentPayload): Observable<ChangesResponse> {
    return this.applied(this.api.post<ChangesResponse>('/investments', { ...payload, name: payload.name.trim() }));
  }

  update(
    id: string,
    payload: Partial<InvestmentDetails> & { current_value?: number; active?: boolean },
  ): Observable<ChangesResponse> {
    return this.applied(
      this.api.patch<ChangesResponse>(`/investments/${id}`, { ...payload, name: payload.name?.trim() }),
    );
  }

  addMovement(investmentId: string, payload: MovementPayload): Observable<ChangesResponse> {
    return this.applied(this.api.post<ChangesResponse>(`/investments/${investmentId}/movements`, payload));
  }

  removeMovement(movementId: string): Observable<ChangesResponse> {
    return this.applied(this.api.delete<ChangesResponse>(`/investments/movements/${movementId}`));
  }

  refreshQuotes(): Observable<ChangesResponse> {
    return this.applied(this.api.post<ChangesResponse>('/investments/quotes'));
  }

  createGoal(payload: GoalPayload): Observable<InvestmentGoal> {
    return this.api
      .post<InvestmentGoal>('/investment-goals', { ...payload, name: payload.name.trim() })
      .pipe(tap((goal) => this.store.apply({ investment_goals: [goal] })));
  }

  updateGoal(id: string, payload: Partial<GoalPayload> & { active?: boolean }): Observable<InvestmentGoal> {
    return this.api
      .patch<InvestmentGoal>(`/investment-goals/${id}`, payload)
      .pipe(tap((goal) => this.store.apply({ investment_goals: [goal] })));
  }

  saveTargets(targets: InvestmentTarget[]): Observable<InvestmentTarget[]> {
    return this.api
      .put<InvestmentTarget[]>('/investment-targets', { targets })
      .pipe(tap((saved) => this.store.apply({ investment_targets: saved })));
  }
}
