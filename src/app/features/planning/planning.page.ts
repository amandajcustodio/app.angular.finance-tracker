import { DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, computed, ElementRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideCalendarDays,
  LucideFlag,
  LucidePiggyBank,
  LucidePlus,
  LucideTarget,
  LucideTriangleAlert,
  LucideWallet,
} from '@lucide/angular';
import { ChartConfiguration } from 'chart.js';
import { InvestmentGoal } from '../../core/models/investment.model';
import { BankService } from '../../core/services/bank.service';
import { EventService } from '../../core/services/event.service';
import { GoalProgress, InvestmentService } from '../../core/services/investment.service';
import { PlanningService } from '../../core/services/planning.service';
import { ThemeService } from '../../core/services/theme.service';
import { todayIsoDate } from '../../core/utils/date.utils';
import { BrDatePipe, BrlPipe } from '../../core/utils/pipes';
import {
  futureValue,
  longMonthLabel,
  monthlyRate,
  monthsUntil,
  monthStart,
  shortMonthLabel,
} from '../../core/utils/planning.utils';
import { ChartBlockComponent } from '../../shared/components/chart-block/chart-block.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { EventDialogComponent, GoalDialogComponent } from './planning-dialogs.component';
import { HolderChipsComponent } from '../../shared/components/holder-chips/holder-chips.component';

const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

@Component({
  selector: 'app-planning-page',
  imports: [
    HolderChipsComponent,
    DecimalPipe,
    RouterLink,
    MatButtonModule,
    MatSlideToggleModule,
    MatTooltipModule,
    LucideCalendarDays,
    LucideFlag,
    LucidePiggyBank,
    LucidePlus,
    LucideTarget,
    LucideTriangleAlert,
    LucideWallet,
    BrlPipe,
    BrDatePipe,
    ChartBlockComponent,
    PageHeaderComponent,
    StatCardComponent,
  ],
  templateUrl: './planning.page.html',
  styleUrl: './planning.page.scss',
})
export class PlanningPage implements AfterViewInit {
  private readonly dialog = inject(MatDialog);
  private readonly theme = inject(ThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly planning = inject(PlanningService);
  readonly events = inject(EventService);
  private readonly investments = inject(InvestmentService);
  private readonly banks = inject(BankService);

  readonly goals = this.investments.goalProgress;
  readonly forecast = this.planning.forecast;
  readonly showPastEvents = signal(false);
  readonly selectedGoalId = signal<string | null>(null);
  readonly monthLabel = shortMonthLabel;
  readonly longMonth = longMonthLabel;

  readonly balance = computed(() => this.banks.totalBalance());
  readonly finalBalance = computed(() => this.forecast().at(-1)?.closing ?? this.balance());
  readonly eventsPending = computed(() => this.forecast().reduce((sum, m) => sum + m.events, 0));
  readonly monthlyGoals = computed(() =>
    this.goals()
      .filter((g) => g.missing > 0)
      .reduce((sum, g) => sum + (g.goal.monthly_contribution ?? 0), 0),
  );

  readonly upcomingEvents = computed(() => {
    const today = todayIsoDate();
    return this.events.activeSummaries().filter((s) => s.event.date >= today);
  });
  readonly pastEvents = computed(() => {
    const today = todayIsoDate();
    return this.events.summaries().filter((s) => s.event.date < today || !s.event.active);
  });

  readonly selectedGoal = computed<GoalProgress | null>(() => {
    const goals = this.goals();
    return goals.find((g) => g.goal.id === this.selectedGoalId()) ?? goals[0] ?? null;
  });

  readonly forecastConfig = computed<ChartConfiguration>(() => {
    this.theme.isDark();
    const months = this.forecast();
    const line = cssVar('--primary', '#4a5059');
    return {
      type: 'bar',
      data: {
        labels: months.map((m) => shortMonthLabel(m.key)),
        datasets: [
          {
            type: 'line',
            label: 'Saldo previsto',
            data: months.map((m) => m.closing),
            borderColor: line,
            backgroundColor: line,
            tension: 0.3,
            pointRadius: 3,
            order: 0,
          },
          {
            label: 'Entradas',
            data: months.map((m) => m.incomes),
            backgroundColor: cssVar('--c-incomes', '#2f7d5c'),
            order: 1,
          },
          {
            label: 'Despesas',
            data: months.map((m) => -m.expenses),
            backgroundColor: cssVar('--c-expenses', '#b5473f'),
            stack: 'out',
            order: 1,
          },
          {
            label: 'Eventos',
            data: months.map((m) => -m.events),
            backgroundColor: cssVar('--warning', '#b5893a'),
            stack: 'out',
            order: 1,
          },
          {
            label: 'Metas',
            data: months.map((m) => -m.goals),
            backgroundColor: cssVar('--c-investments', '#3f6fa8'),
            stack: 'out',
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (ctx) =>
                `${ctx.dataset.label}: ${Math.abs(Number(ctx.raw)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`,
            },
          },
        },
        scales: { x: { stacked: true }, y: { stacked: false } },
      },
    } as ChartConfiguration;
  });

  /** Caminho previsto da meta selecionada até atingir (ou até o prazo, no máximo 10 anos). */
  readonly goalConfig = computed<ChartConfiguration | null>(() => {
    this.theme.isDark();
    const g = this.selectedGoal();
    if (!g) return null;
    const today = todayIsoDate();
    const rate = monthlyRate(g.goal.expected_rate);
    const monthly = g.goal.monthly_contribution ?? 0;
    const untilDeadline = g.goal.target_date ? monthsUntil(today, g.goal.target_date) : 0;
    const horizon = Math.min(120, Math.max(12, (g.monthsToReach ?? 0) + 1, untilDeadline + 1));
    const labels: string[] = [];
    const values: number[] = [];
    for (let i = 0; i <= horizon; i++) {
      labels.push(shortMonthLabel(monthStart(today, i)));
      values.push(Math.round(futureValue(g.current, monthly, rate, i) * 100) / 100);
    }
    const color = cssVar('--c-investments', '#3f6fa8');
    return {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Projeção',
            data: values,
            borderColor: color,
            backgroundColor: color + '22',
            fill: true,
            tension: 0.25,
            pointRadius: 0,
          },
          {
            label: 'Valor-alvo',
            data: labels.map(() => g.goal.target_amount),
            borderColor: cssVar('--text-secondary', '#6b726e'),
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom' } },
      },
    } as ChartConfiguration;
  });

  ngAfterViewInit(): void {
    // Link vindo da página de investimentos: /planning#goal-<id>
    const fragment = this.route.snapshot.fragment;
    if (fragment?.startsWith('goal-')) {
      this.selectedGoalId.set(fragment.slice(5));
      setTimeout(() => this.host.nativeElement.querySelector(`#${CSS.escape(fragment)}`)?.scrollIntoView({ block: 'center' }));
    }
  }

  goalStatus(g: GoalProgress): { text: string; tone: 'ok' | 'warn' | 'muted' } {
    if (g.missing <= 0) return { text: 'Meta atingida 🎉', tone: 'ok' };
    if (g.reachMonth) {
      const when = longMonthLabel(g.reachMonth);
      if (g.onTrack === false) return { text: `Previsão: ${when} — depois do prazo`, tone: 'warn' };
      return { text: `Previsão: ${when}`, tone: 'ok' };
    }
    if (!g.goal.monthly_contribution) return { text: 'Defina um aporte mensal para ver a previsão', tone: 'muted' };
    return { text: 'Neste ritmo leva mais de 50 anos', tone: 'warn' };
  }

  daysLabel(days: number): string {
    if (days === 0) return 'hoje';
    if (days === 1) return 'amanhã';
    if (days < 0) return `há ${-days} dia${days === -1 ? '' : 's'}`;
    if (days < 60) return `em ${days} dias`;
    const months = Math.round(days / 30.44);
    return `em ${months} meses`;
  }

  budgetPercent(planned: number, budget: number | null): number {
    if (!budget) return 0;
    return Math.min(100, (planned / budget) * 100);
  }

  openGoal(goal: InvestmentGoal | null): void {
    this.dialog.open(GoalDialogComponent, { data: goal, width: '560px', maxWidth: '95vw' });
  }

  openEvent(): void {
    this.dialog.open(EventDialogComponent, { data: null, width: '520px', maxWidth: '95vw' });
  }
}
