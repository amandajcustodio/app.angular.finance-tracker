import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { ChartConfiguration } from 'chart.js';
import {
  LucideWallet,
  LucideTrendingUp,
  LucideTrendingDown,
  LucidePiggyBank,
} from '@lucide/angular';
import {
  DashboardService,
  PERIOD_LABELS,
  PeriodPreset,
} from '../../../core/services/dashboard.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ChartBlockComponent } from '../../../shared/components/chart-block/chart-block.component';
import { BrDatePipe, BrlPipe } from '../../../core/utils/pipes';
import { expenseStatusLabel, INCOME_STATUS_LABELS } from '../../../core/utils/labels';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    FormsModule,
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
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  readonly dashboard = inject(DashboardService);
  readonly presets = Object.entries(PERIOD_LABELS) as [PeriodPreset, string][];
  readonly chartTick = signal(0);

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
    const series = this.dashboard.monthlySeries();
    return {
      type: 'bar',
      data: {
        labels: series.map((item) => item.label),
        datasets: [
          { label: 'Receitas', data: series.map((item) => item.income), backgroundColor: '#3d8b6e' },
          { label: 'Despesas', data: series.map((item) => item.expense), backgroundColor: '#c97878' },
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
        datasets: [{ data: data.map((item) => item.value), backgroundColor: ['#3d8b6e', '#c97878', '#8aa37a', '#d4a373', '#6b8cae', '#b0a3d4', '#9aa58e'] }],
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
    };
  });

  readonly lineConfig = computed<ChartConfiguration>(() => {
    this.chartTick();
    const data = this.dashboard.balanceFlow();
    return {
      type: 'line',
      data: {
        labels: data.map((item) => item.label),
        datasets: [
          {
            label: 'Saldo',
            data: data.map((item) => item.value),
            borderColor: '#3d8b6e',
            backgroundColor: 'rgba(61,139,110,0.12)',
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
