import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { LucideEllipsis, LucidePencil, LucideRefreshCw, LucideTrash2 } from '@lucide/angular';
import { InvestmentMovement, InvestmentMovementType } from '../../../core/models/investment.model';
import { BankService } from '../../../core/services/bank.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { InvestmentService } from '../../../core/services/investment.service';
import { ThemeService } from '../../../core/services/theme.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate, fromJsDate, toDateOnlyString, todayIsoDate } from '../../../core/utils/date.utils';
import { averagePrice, daysBetween, estimateTax, rateLabel } from '../../../core/utils/investment.utils';
import {
  INVESTMENT_LIQUIDITY_LABELS,
  INVESTMENT_MOVEMENT_LABELS,
  INVESTMENT_RISK_LABELS,
  INVESTMENT_TYPE_LABELS,
} from '../../../core/utils/labels';
import { BrDatePipe, BrlPipe } from '../../../core/utils/pipes';
import { ChartBlockComponent } from '../../../shared/components/chart-block/chart-block.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { UpdateValueDialogComponent } from './update-value-dialog.component';

const QUOTED = ['stocks', 'reits', 'crypto'];

import { AppStore } from '../../../core/repositories/app-store';
const NO_BANK = '__none__';

@Component({
  selector: 'app-investment-detail-page',
  imports: [
    DecimalPipe,
    PercentPipe,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    LucideEllipsis,
    LucidePencil,
    LucideRefreshCw,
    LucideTrash2,
    BrDatePipe,
    BrlPipe,
    MatSelectModule,
    ChartBlockComponent,
    EmptyStateComponent,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './investment-detail.page.html',
  styles: `
    .head-actions { display: flex; gap: var(--space-2); align-items: center; flex-wrap: wrap; }
    .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-5); }
    .kpis span { display: block; color: var(--text-secondary); font-size: 0.8125rem; margin-bottom: var(--space-1); }
    .kpis strong { font-size: 1.375rem; font-weight: 650; letter-spacing: -0.02em; }
    .kpis small { display: block; margin-top: 2px; font-size: 0.8125rem; color: var(--text-secondary); }
    .up { color: var(--success); }
    .down { color: var(--danger); }
    .badges { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    .col { display: flex; flex-direction: column; gap: var(--space-5); min-width: 0; }
    .chart-empty { margin: 0; padding: var(--space-6) 0; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
    .mv-type { display: inline-flex; align-items: center; gap: var(--space-2); }
    .mv-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .mv-dot.contribution { background: var(--primary); }
    .mv-dot.withdrawal { background: var(--danger); }
    .mv-dot.income { background: var(--warning, #c9a94e); }
    .mv-sub { display: block; color: var(--text-secondary); font-size: 0.8125rem; }
    .seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-2); }
    .seg .chip { justify-content: center; }
    .flow-hint { margin: 0; font-size: 0.8125rem; color: var(--text-secondary); }
    .tax { margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--border); }
    .tax p { margin: var(--space-2) 0 0; font-size: 0.8125rem; color: var(--text-secondary); }
    @media (max-width: 900px) {
      .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
    }
  `,
})
export class InvestmentDetailPage {
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly service = inject(InvestmentService);
  private readonly banks = inject(BankService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly theme = inject(ThemeService);
  private readonly fb = inject(FormBuilder);

  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly typeLabels = INVESTMENT_TYPE_LABELS;
  readonly movementLabels = INVESTMENT_MOVEMENT_LABELS;
  readonly movementTypes = Object.entries(INVESTMENT_MOVEMENT_LABELS) as [InvestmentMovementType, string][];
  readonly saving = signal(false);

  readonly item = computed(() => this.store.rawState().investments.find((i) => i.id === this.id) ?? null);
  readonly isQuoted = computed(() => QUOTED.includes(this.item()?.type ?? ''));

  readonly profit = computed(() => {
    const item = this.item();
    if (!item) return { value: 0, percent: 0 };
    const value = item.current_value - item.invested_amount;
    return { value, percent: item.invested_amount ? (value / item.invested_amount) * 100 : 0 };
  });

  readonly institution = computed(() => {
    const item = this.item();
    if (!item) return null;
    if (item.bank_id) return this.banks.banks().find((b) => b.id === item.bank_id)?.name ?? null;
    return item.institution_name;
  });

  readonly details = computed(() => {
    const item = this.item();
    if (!item) return [];
    const today = todayIsoDate();
    const rows: { label: string; value: string }[] = [];
    const rate = rateLabel(item);
    if (rate) rows.push({ label: 'Rentabilidade', value: rate });
    if (item.liquidity) {
      const liquidity =
        item.liquidity === 'd_plus' && item.liquidity_days !== null
          ? `D+${item.liquidity_days}`
          : INVESTMENT_LIQUIDITY_LABELS[item.liquidity];
      rows.push({ label: 'Liquidez', value: liquidity });
    }
    if (item.risk) rows.push({ label: 'Risco', value: INVESTMENT_RISK_LABELS[item.risk] });
    rows.push({ label: 'Aplicado em', value: formatDate(item.start_date) });
    if (item.maturity_date) {
      const days = daysBetween(today, item.maturity_date);
      const when = days > 0 ? ` (em ${days} dia${days === 1 ? '' : 's'})` : days === 0 ? ' (hoje)' : ' (vencido)';
      rows.push({ label: 'Vencimento', value: formatDate(item.maturity_date) + when });
    }
    const goal = item.goal_id ? this.service.goals().find((g) => g.id === item.goal_id) : null;
    if (goal) rows.push({ label: 'Meta', value: goal.name });
    if (item.ticker) rows.push({ label: 'Ticker', value: item.ticker });
    if (item.quantity) {
      rows.push({ label: 'Quantidade', value: item.quantity.toLocaleString('pt-BR', { maximumFractionDigits: 8 }) });
      const avg = averagePrice(item);
      if (avg !== null) {
        rows.push({ label: 'Preço médio', value: avg.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) });
      }
    }
    if (item.last_quote_at) {
      rows.push({ label: 'Última cotação', value: new Date(item.last_quote_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) });
    }
    rows.push({ label: 'Imposto de renda', value: item.tax_exempt ? 'Isento' : 'Tributável' });
    return rows;
  });

  readonly tax = computed(() => {
    const item = this.item();
    return item && item.active ? estimateTax(item) : null;
  });

  readonly movements = computed(() =>
    this.store
      .rawState()
      .investment_movements.filter((m) => m.investment_id === this.id)
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
  );

  readonly bankNames = computed(() => new Map(this.banks.banks().map((b) => [b.id, b.name])));

  readonly history = computed(() =>
    this.store
      .rawState()
      .investment_valuations.filter((v) => v.investment_id === this.id)
      .sort((a, b) => a.date.localeCompare(b.date)),
  );

  readonly chartConfig = computed<ChartConfiguration>(() => {
    this.theme.isDark();
    const points = this.history();
    const css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue('--primary').trim() || '#3d8b6e';
    const muted = css.getPropertyValue('--text-secondary').trim() || '#6b726e';
    return {
      type: 'line',
      data: {
        labels: points.map((p) => formatDate(p.date)),
        datasets: [
          {
            label: 'Valor',
            data: points.map((p) => p.value),
            borderColor: primary,
            backgroundColor: primary + '22',
            fill: true,
            tension: 0.25,
            pointRadius: points.length > 30 ? 0 : 3,
          },
          {
            label: 'Aplicado',
            data: points.map((p) => p.invested),
            borderColor: muted,
            borderDash: [5, 4],
            pointRadius: 0,
            stepped: true,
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
                `${ctx.dataset.label}: ${Number(ctx.parsed.y).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`,
            },
          },
        },
        scales: { y: { ticks: { callback: (v) => Number(v).toLocaleString('pt-BR', { notation: 'compact', maximumSignificantDigits: 3 }) } } },
      },
    };
  });

  readonly movementForm = this.fb.group({
    type: this.fb.nonNullable.control<InvestmentMovementType>('contribution'),
    date: this.fb.control<Date | null>(new Date(), Validators.required),
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    quantity: this.fb.control<number | null>(null, [Validators.min(0)]),
    /** Banco de origem/destino do dinheiro; NO_BANK = só registra na carteira. */
    bank_id: this.fb.nonNullable.control<string>(NO_BANK),
    notes: this.fb.nonNullable.control('', Validators.maxLength(300)),
  });
  private readonly movementValue = toSignal(this.movementForm.valueChanges, {
    initialValue: this.movementForm.getRawValue(),
  });
  readonly movementType = computed(() => this.movementValue().type ?? 'contribution');
  readonly movementBank = computed(() => {
    const bank = this.movementValue().bank_id;
    return bank && bank !== NO_BANK ? bank : null;
  });
  readonly NO_BANK = NO_BANK;
  readonly activeBanks = computed(() => this.banks.banks().filter((b) => b.active));
  readonly maxDate = new Date();

  flowHint(): string {
    if (!this.movementBank()) {
      return 'Sem origem: registra só na carteira, sem mexer no saldo de nenhum banco.';
    }
    return this.movementType() === 'contribution'
      ? 'Gera uma saída no extrato do banco escolhido.'
      : 'Gera uma entrada no extrato do banco escolhido.';
  }

  addMovement(): void {
    const item = this.item();
    if (!item || this.movementForm.invalid || this.saving()) {
      this.movementForm.markAllAsTouched();
      return;
    }
    const v = this.movementForm.getRawValue();
    this.saving.set(true);
    this.service
      .addMovement(item.id, {
        type: v.type,
        date: toDateOnlyString(fromJsDate(v.date!)),
        amount: v.amount!,
        quantity: this.isQuoted() && v.type !== 'income' ? v.quantity || null : null,
        bank_id: v.bank_id === NO_BANK ? null : v.bank_id,
        notes: v.notes.trim() || null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success(`${INVESTMENT_MOVEMENT_LABELS[v.type]} registrado.`);
          this.movementForm.reset({ type: v.type, date: new Date(), amount: null, quantity: null, bank_id: v.bank_id, notes: '' });
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.toast.error(err.message);
        },
      });
  }

  async removeMovement(movement: InvestmentMovement): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Excluir movimento?',
      message: movement.bank_id
        ? 'O efeito na carteira é desfeito e a movimentação gerada no banco é removida, devolvendo o saldo.'
        : 'O efeito na carteira é desfeito.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    this.service.removeMovement(movement.id).subscribe({
      next: () => this.toast.success('Movimento excluído.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  updateValue(): void {
    const item = this.item();
    if (!item) return;
    this.dialog
      .open(UpdateValueDialogComponent, { data: item, width: '420px' })
      .afterClosed()
      .subscribe((value?: number) => {
        if (value === undefined) return;
        this.service.update(item.id, { current_value: value }).subscribe({
          next: () => this.toast.success('Valor atualizado.'),
          error: (err: Error) => this.toast.error(err.message),
        });
      });
  }

  refreshQuote(): void {
    this.service.refreshQuotes().subscribe({
      next: (r) =>
        r.errors?.length ? this.toast.error(r.errors.join(' · ')) : this.toast.success('Cotação atualizada.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  async toggle(): Promise<void> {
    const item = this.item();
    if (!item) return;
    if (item.active) {
      const ok = await this.confirm.confirm({
        title: 'Encerrar investimento?',
        message: `${item.name} sai dos totais da carteira. Se você resgatou o dinheiro, registre antes o resgate para ele voltar ao banco.`,
        confirmLabel: 'Encerrar',
        danger: true,
      });
      if (!ok) return;
    }
    this.service.update(item.id, { active: !item.active }).subscribe({
      next: () => {
        this.toast.success(item.active ? 'Investimento encerrado.' : 'Investimento reativado.');
        if (item.active) void this.router.navigate(['/investments']);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
