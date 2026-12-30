import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { ChartConfiguration } from 'chart.js';
import {
  LucideWallet,
  LucideTrendingUp,
  LucideTrendingDown,
  LucidePiggyBank,
  LucideFlag,
} from '@lucide/angular';
import {
  DashboardService,
  PERIOD_LABELS,
  PeriodPreset,
} from '../../../core/services/dashboard.service';
import { InvestmentService } from '../../../core/services/investment.service';
import { ThemeService } from '../../../core/services/theme.service';
import { daysBetween } from '../../../core/utils/investment.utils';
import { todayIsoDate } from '../../../core/utils/date.utils';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { AppStore } from '../../../core/repositories/app-store';
import { EventService } from '../../../core/services/event.service';
import { ChartBlockComponent } from '../../../shared/components/chart-block/chart-block.component';
import { BrDatePipe, BrlPipe } from '../../../core/utils/pipes';
import { expenseStatusLabel, INCOME_STATUS_LABELS } from '../../../core/utils/labels';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';

/** Lê uma cor do tema atual (variáveis CSS em styles.scss). */
const cssVar = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

@Component({
  selector: 'app-dashboard-page',
  imports: [
    HolderChipsComponent,
    FormsModule,
    RouterLink,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    PageHeaderComponent,
    StatCardComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    ChartBlockComponent,
    BrDatePipe,
    BrlPipe,
    LucideWallet,
    LucideTrendingUp,
    LucideTrendingDown,
    LucidePiggyBank,
    LucideFlag,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  readonly dashboard = inject(DashboardService);
  readonly presets = Object.entries(PERIOD_LABELS) as [PeriodPreset, string][];
  readonly chartTick = signal(0);
  private readonly theme = inject(ThemeService);
  private readonly investments = inject(InvestmentService);
  readonly store = inject(AppStore);
  private readonly events = inject(EventService);
  /** Totais por pessoa: só faz sentido com o filtro em "Todos". */
  readonly showByHolder = computed(() => this.store.holderFilter() === 'all' && this.dashboard.byHolder().length > 1);
  readonly nextEvents = computed(() => {
    const today = todayIsoDate();
    return this.events.activeSummaries().filter((s) => s.event.date >= today).slice(0, 4);
  });
  readonly hasInvestments = computed(() => this.investments.active().length > 0);
  readonly invested = this.investments.summary;
  /** Patrimônio = saldo das contas + valor atual dos investimentos. */
  readonly netWorth = computed(() => this.dashboard.currentBalance() + this.invested().current);
  readonly maturities = computed(() => {
    const today = todayIsoDate();
    return this.investments
      .upcomingMaturities(60)
      .slice(0, 5)
      .map((item) => ({ item, days: daysBetween(today, item.maturity_date!) }));
  });

  constructor() {
    effect(() => {
      this.dashboard.monthlySeries();
      this.dashboard.expensesByCategory();
      this.dashboard.balanceFlow();
      this.chartTick.update((n) => n + 1);
    });
  }

  readonly barConfig = computed<ChartConfiguration>(() => {
    this.chartTick();
    this.theme.isDark();
    const series = this.dashboard.monthlySeries();
    return {
      type: 'bar',
      data: {
        labels: series.map((item) => item.label),
        datasets: [
          { label: 'Receitas', data: series.map((item) => item.income), backgroundColor: cssVar('--c-incomes', '#2f7d5c') },
          { label: 'Despesas', data: series.map((item) => item.expense), backgroundColor: cssVar('--c-expenses', '#b5473f') },
        ],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    };
  });

  readonly donutConfig = computed<ChartConfiguration>(() => {
    this.chartTick();
    const data = this.dashboard.expensesByCategory();
    return {
      type: 'doughnut',
      data: {
        labels: data.map((item) => item.label),
        datasets: [{ data: data.map((item) => item.value), backgroundColor: ['#c0574f', '#d4a373', '#6b8cae', '#8aa37a', '#b0a3d4', '#c97878', '#9aa58e'] }],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    };
  });

  readonly lineConfig = computed<ChartConfiguration>(() => {
    this.chartTick();
    this.theme.isDark();
    const data = this.dashboard.balanceFlow();
    const color = cssVar('--primary', '#4a5059');
    return {
      type: 'line',
      data: {
        labels: data.map((item) => item.label),
        datasets: [
          {
            label: 'Saldo',
            data: data.map((item) => item.value),
            borderColor: color,
            backgroundColor: color + '1f',
            fill: true,
            tension: 0.35,
          },
        ],
      },
      options: { responsive: true, plugins: { legend: { display: false } } },
    };
  });

  statusLabel(item: { kind: string; status: string; overdue: boolean }): string {
    if (item.kind === 'income') {
      return item.overdue
        ? 'Atrasado'
        : INCOME_STATUS_LABELS[item.status as 'pending' | 'received' | 'canceled'] ?? item.status;
    }
    return expenseStatusLabel(
      item.status === 'overdue' ? 'pending' : (item.status as 'pending'),
      item.overdue,
    );
  }

  onCustomStart(start: string): void {
    const end = this.dashboard.customRange()?.end ?? start;
    this.dashboard.customRange.set({ start, end });
  }

  onCustomEnd(end: string): void {
    const start = this.dashboard.customRange()?.start ?? end;
    this.dashboard.customRange.set({ start, end });
  }
}
