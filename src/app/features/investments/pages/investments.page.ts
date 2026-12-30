import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  LucideCalculator,
  LucideCoins,
  LucideEllipsis,
  LucidePiggyBank,
  LucidePlus,
  LucideRefreshCw,
  LucideTrendingUp,
  LucideWallet,
} from '@lucide/angular';
import { Investment, InvestmentType } from '../../../core/models/investment.model';
import { BankService } from '../../../core/services/bank.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { InvestmentService } from '../../../core/services/investment.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/date.utils';
import { rateLabel } from '../../../core/utils/investment.utils';
import { INVESTMENT_TYPE_LABELS } from '../../../core/utils/labels';
import { BrDatePipe, BrlPipe } from '../../../core/utils/pipes';
import { ChartBlockComponent } from '../../../shared/components/chart-block/chart-block.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { TargetsDialogComponent } from './targets-dialog.component';
import { UpdateValueDialogComponent } from './update-value-dialog.component';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';

const PALETTE = ['#3d8b6e', '#6b8cae', '#d4a373', '#8aa37a', '#b0a3d4', '#c97878', '#5fa8a0', '#c9a94e', '#9aa58e'];
const TYPE_ORDER = Object.keys(INVESTMENT_TYPE_LABELS) as InvestmentType[];
const colorFor = (type: InvestmentType) => PALETTE[TYPE_ORDER.indexOf(type) % PALETTE.length];

interface InvestmentView {
  item: Investment;
  institution: string;
  rate: string | null;
  profit: number;
  profitPercent: number;
}

@Component({
  selector: 'app-investments-page',
  imports: [
    HolderChipsComponent,
    DecimalPipe,
    FormsModule,
    RouterLink,
    MatButtonModule,
    MatMenuModule,
    MatSlideToggleModule,
    LucideCalculator,
    LucideCoins,
    LucideEllipsis,
    LucidePiggyBank,
    LucidePlus,
    LucideRefreshCw,
    LucideTrendingUp,
    LucideWallet,
    BrDatePipe,
    BrlPipe,
    ChartBlockComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    StatCardComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './investments.page.html',
  styles: `
    .head-actions { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-4); }
    .list-col { display: flex; flex-direction: column; gap: var(--space-4); min-width: 0; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); flex-wrap: wrap; }
    .toolbar-end { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; }
    .name-cell { min-width: 200px; }
    .type { color: var(--text-secondary); font-size: 0.8125rem; display: block; font-weight: 400; }
    .profit { font-weight: 600; }
    .profit small { display: block; font-weight: 500; font-size: 0.75rem; }
    .up { color: var(--success); }
    .down { color: var(--danger); }
    .alloc-card { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: var(--space-8); align-items: center; }
    .donut { width: 180px; }
    .alloc { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; font-size: 0.875rem; }
    .alloc li {
      display: grid;
      grid-template-columns: 10px minmax(110px, 1fr) minmax(90px, auto) 56px minmax(150px, auto);
      gap: var(--space-4);
      align-items: center;
      padding: var(--space-2) 0;
      border-bottom: 1px solid var(--border);
    }
    .alloc li:last-child { border-bottom: 0; }
    .alloc li.head { color: var(--text-secondary); font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; padding-top: 0; }
    .alloc .dot { width: 10px; height: 10px; border-radius: 3px; }
    .alloc .pct { text-align: right; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
    .alloc .gap { text-align: right; font-size: 0.8125rem; color: var(--text-secondary); }
    .alloc .gap strong { color: var(--text-primary); font-weight: 600; }
    .alloc .gap.ok { color: var(--success); }
    .goals { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: var(--space-4); }
    .goal {
      text-align: left; display: flex; flex-direction: column; gap: var(--space-2);
      padding: var(--space-4); border: 1px solid var(--border); border-radius: var(--radius-sm);
      background: var(--surface); cursor: pointer; font: inherit; color: inherit; text-decoration: none;
    }
    .goal:hover { border-color: var(--border-strong); }
    .goal:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
    .goal-head { display: flex; justify-content: space-between; gap: var(--space-3); font-weight: 600; }
    .goal-head span { color: var(--primary); font-variant-numeric: tabular-nums; }
    .bar { height: 8px; border-radius: 999px; background: var(--surface-muted); overflow: hidden; }
    .bar div { height: 100%; border-radius: inherit; background: var(--primary); transition: width 0.3s; }
    .goal small { color: var(--text-secondary); font-size: 0.8125rem; }
    .goal-empty { margin: 0; color: var(--text-secondary); font-size: 0.875rem; }
    .goal-empty a { color: var(--primary); }
    tr.inactive td { opacity: 0.6; }
    @media (max-width: 1100px) {
      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 900px) {
      .alloc-card { grid-template-columns: minmax(0, 1fr); gap: var(--space-4); justify-items: center; }
      .alloc-card > div:last-child { width: 100%; }
      .alloc li { grid-template-columns: 10px minmax(0, 1fr) auto 48px; }
      .alloc .gap { grid-column: 2 / -1; text-align: left; }
      .alloc li.head { display: none; }
    }
    @media (max-width: 720px) {
      .stats { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
    }
  `,
})
export class InvestmentsPage {
  private readonly service = inject(InvestmentService);
  private readonly banks = inject(BankService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  readonly store = inject(AppStore);
  /** Com o filtro em "Todos", mostra de quem é cada investimento. */
  readonly showHolder = computed(() => this.store.holders().length > 0 && this.store.holderFilter() === 'all');

  readonly typeLabels = INVESTMENT_TYPE_LABELS;
  readonly showInactive = signal(false);
  readonly type = signal<InvestmentType | 'all'>('all');
  readonly quoting = signal(false);
  readonly summary = this.service.summary;
  readonly goals = this.service.goalProgress;
  readonly hasAutoQuote = this.service.hasAutoQuote;
  readonly hasTargets = computed(() => this.service.targets().length > 0);
  readonly hasAny = computed(() => this.service.investments().length > 0);
  readonly history = this.service.portfolioHistory;

  /** Tipos que existem na carteira, para os chips de filtro. */
  readonly types = computed(() => {
    const present = new Set(this.service.active().map((item) => item.type));
    return TYPE_ORDER.filter((t) => present.has(t));
  });

  readonly views = computed<InvestmentView[]>(() => {
    const bankNames = new Map(this.banks.banks().map((b) => [b.id, b.name]));
    return this.service
      .investments()
      .filter((item) => this.showInactive() || item.active)
      .filter((item) => this.type() === 'all' || item.type === this.type())
      .map((item) => {
        const profit = item.current_value - item.invested_amount;
        return {
          item,
          institution: (item.bank_id && bankNames.get(item.bank_id)) || item.institution_name || '—',
          rate: rateLabel(item),
          profit,
          profitPercent: item.invested_amount ? (profit / item.invested_amount) * 100 : 0,
        };
      })
      .sort((a, b) => Number(b.item.active) - Number(a.item.active) || b.item.current_value - a.item.current_value);
  });

  readonly allocation = computed(() =>
    this.service.allocation().map((row) => ({ ...row, label: INVESTMENT_TYPE_LABELS[row.type], color: colorFor(row.type) })),
  );

  readonly donutConfig = computed<ChartConfiguration>(() => {
    this.theme.isDark();
    const data = this.allocation().filter((d) => d.value > 0);
    return {
      type: 'doughnut',
      data: {
        labels: data.map((d) => d.label),
        datasets: [{ data: data.map((d) => d.value), backgroundColor: data.map((d) => d.color), borderWidth: 0 }],
      },
      options: { responsive: true, cutout: '68%', plugins: { legend: { display: false } } },
    };
  });

  readonly historyConfig = computed<ChartConfiguration>(() => {
    this.theme.isDark();
    const points = this.history();
    const css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue('--primary').trim() || '#3d8b6e';
    const muted = css.getPropertyValue('--text-secondary').trim() || '#6b726e';
    const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return {
      type: 'line',
      data: {
        labels: points.map((p) => formatDate(p.date)),
        datasets: [
          {
            label: 'Valor da carteira',
            data: points.map((p) => p.value),
            borderColor: primary,
            backgroundColor: primary + '22',
            fill: true,
            tension: 0.25,
            pointRadius: points.length > 30 ? 0 : 3,
          },
          { label: 'Aplicado', data: points.map((p) => p.invested), borderColor: muted, borderDash: [5, 4], pointRadius: 0, stepped: true },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${brl(Number(ctx.parsed.y))}` } },
        },
        scales: { y: { ticks: { callback: (v) => Number(v).toLocaleString('pt-BR', { notation: 'compact', maximumSignificantDigits: 3 }) } } },
      },
    };
  });

  profitHint(): string {
    const { profitPercent } = this.summary();
    const sign = profitPercent > 0 ? '+' : '';
    return `${sign}${profitPercent.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% sobre o aplicado`;
  }

  open(view: InvestmentView): void {
    void this.router.navigate(['/investments', view.item.id]);
  }

  edit(view: InvestmentView): void {
    void this.router.navigate(['/investments', view.item.id, 'edit']);
  }

  openTargets(): void {
    this.dialog.open(TargetsDialogComponent, { width: '440px' });
  }

  refreshQuotes(): void {
    this.quoting.set(true);
    this.service.refreshQuotes().subscribe({
      next: (r) => {
        this.quoting.set(false);
        if (r.errors?.length) {
          this.toast.error(`Algumas cotações falharam: ${r.errors.join(' · ')}`);
        } else {
          this.toast.success(r.updated ? `${r.updated} cotação(ões) atualizada(s).` : 'Cotações já estavam em dia.');
        }
      },
      error: (err: Error) => {
        this.quoting.set(false);
        this.toast.error(err.message);
      },
    });
  }

  updateValue(view: InvestmentView): void {
    this.dialog
      .open(UpdateValueDialogComponent, { data: view.item, width: '420px' })
      .afterClosed()
      .subscribe((value?: number) => {
        if (value === undefined) {
          return;
        }
        this.service.update(view.item.id, { current_value: value }).subscribe({
          next: () => this.toast.success('Valor atualizado.'),
          error: (err: Error) => this.toast.error(err.message),
        });
      });
  }

  async toggle(view: InvestmentView): Promise<void> {
    const { item } = view;
    if (item.active) {
      const ok = await this.confirm.confirm({
        title: 'Encerrar investimento?',
        message: `${item.name} sai dos totais da carteira. Se você resgatou o dinheiro, registre antes o resgate na página do investimento.`,
        confirmLabel: 'Encerrar',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    this.service.update(item.id, { active: !item.active }).subscribe({
      next: () => this.toast.success(item.active ? 'Investimento encerrado.' : 'Investimento reativado.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
