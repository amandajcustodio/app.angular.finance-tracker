import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LucidePencil, LucidePlus, LucideTrash2 } from '@lucide/angular';
import { AppStore } from '../../core/repositories/app-store';
import { ConfirmService } from '../../core/services/confirm.service';
import { EventService } from '../../core/services/event.service';
import { ToastService } from '../../core/services/toast.service';
import { isOverdue, todayIsoDate } from '../../core/utils/date.utils';
import { expenseStatusLabel } from '../../core/utils/labels';
import { BrDatePipe, BrlPipe } from '../../core/utils/pipes';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EventDialogComponent } from './planning-dialogs.component';

@Component({
  selector: 'app-event-detail-page',
  imports: [
    RouterLink,
    MatButtonModule,
    LucidePencil,
    LucidePlus,
    LucideTrash2,
    BrlPipe,
    BrDatePipe,
    EmptyStateComponent,
    PageHeaderComponent,
    StatusBadgeComponent,
  ],
  template: `
    @if (summary(); as s) {
      <app-page-header
        [title]="s.event.name"
        [subtitle]="(s.event.date | brDate) + ' · ' + countdown()"
        [breadcrumbs]="[{ label: 'Planejamento', path: '/planning' }, { label: s.event.name }]"
      >
        <button mat-stroked-button type="button" (click)="edit()"><svg lucidePencil [size]="16"></svg>Editar</button>
        <a mat-flat-button routerLink="/expenses/new" [queryParams]="{ event: s.event.id }">
          <svg lucidePlus [size]="18"></svg>Adicionar gasto
        </a>
      </app-page-header>

      <section class="card meta">
        <div><span>Orçamento</span><strong>{{ s.event.budget === null ? '—' : (s.event.budget | brl) }}</strong></div>
        <div><span>Previsto</span><strong>{{ s.planned | brl }}</strong></div>
        <div><span>Pago</span><strong class="ok">{{ s.paid | brl }}</strong></div>
        <div><span>Pendente</span><strong>{{ s.pending | brl }}</strong></div>
        @if (s.remaining !== null) {
          <div>
            <span>{{ s.remaining < 0 ? 'Acima do orçamento' : 'Disponível' }}</span>
            <strong [class.bad]="s.remaining < 0">{{ (s.remaining < 0 ? -s.remaining : s.remaining) | brl }}</strong>
          </div>
        }
      </section>
      @if (s.event.budget) {
        <div class="bar" [class.over]="s.remaining !== null && s.remaining < 0" role="progressbar"
             [attr.aria-valuenow]="percent()" aria-valuemin="0" aria-valuemax="100">
          <div class="paid" [style.width.%]="paidPercent()"></div>
          <div class="pending" [style.width.%]="percent() - paidPercent()"></div>
        </div>
      }
      @if (s.event.notes) {
        <p class="notes">{{ s.event.notes }}</p>
      }

      <section class="card">
        <h2>Gastos do evento</h2>
        @if (!rows().length) {
          <app-empty-state
            title="Nenhum gasto ainda"
            message="Adicione passagens, hospedagem, presentes… Cada gasto entra em Despesas como pendente, com o vencimento que você informar."
          />
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Gasto</th>
                  @if (hasHolders()) {
                    <th>Pessoa</th>
                  }
                  <th>Vencimento</th>
                  <th class="r">Valor</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.installment.id) {
                  <tr>
                    <td data-label="Gasto">
                      <a [routerLink]="['/expenses', row.expense.id]">{{ row.expense.name }}</a>
                      @if (row.total > 1) {
                        <small> · {{ row.installment.installment_number }}/{{ row.total }}</small>
                      }
                    </td>
                    @if (hasHolders()) {
                      <td data-label="Pessoa">{{ store.holderName(row.expense.holder_id) }}</td>
                    }
                    <td data-label="Vencimento">{{ row.installment.due_date | brDate }}</td>
                    <td data-label="Valor" class="r num">{{ row.installment.amount | brl }}</td>
                    <td data-label="Status">
                      <app-status-badge [label]="row.label" [tone]="row.overdue ? 'overdue' : row.installment.status" />
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <div class="danger-zone">
        <button mat-button type="button" class="danger" (click)="remove()"><svg lucideTrash2 [size]="16"></svg>Excluir evento</button>
      </div>
    } @else {
      <app-page-header title="Evento não encontrado" [breadcrumbs]="[{ label: 'Planejamento', path: '/planning' }]" />
      <app-empty-state title="Evento não encontrado" message="Ele pode ter sido excluído." />
    }
  `,
  styles: `
    .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-4); }
    .meta div { display: flex; flex-direction: column; gap: 2px; }
    .meta span { color: var(--text-secondary); font-size: 0.8125rem; }
    .meta strong { font-size: 1.25rem; font-weight: 650; font-variant-numeric: tabular-nums; }
    .meta .ok { color: var(--success); }
    .meta .bad { color: var(--danger); }
    .bar { display: flex; height: 10px; border-radius: 999px; background: var(--surface-muted); overflow: hidden; }
    .bar .paid { background: var(--success); }
    .bar .pending { background: var(--warning); }
    .bar.over .pending { background: var(--danger); }
    .notes { margin: 0; color: var(--text-secondary); white-space: pre-line; }
    .r { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    td a { color: var(--text-primary); font-weight: 500; }
    td small { color: var(--text-secondary); }
    .danger-zone { display: flex; justify-content: flex-end; }
    .danger { color: var(--danger); }
  `,
})
export class EventDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly events = inject(EventService);
  readonly store = inject(AppStore);
  readonly id = this.route.snapshot.paramMap.get('id')!;

  readonly summary = computed(() => this.events.summaries().find((s) => s.event.id === this.id) ?? null);
  readonly hasHolders = computed(() => this.store.holders().length > 0);

  readonly rows = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return s.expenses
      .flatMap(({ expense, installments }) =>
        installments.map((installment) => {
          const overdue = isOverdue(installment.due_date, installment.status);
          return {
            expense,
            installment,
            total: expense.installment_count,
            overdue,
            label: expenseStatusLabel(installment.status, overdue),
          };
        }),
      )
      .sort((a, b) => a.installment.due_date.localeCompare(b.installment.due_date));
  });

  readonly percent = computed(() => {
    const s = this.summary();
    return s?.event.budget ? Math.min(100, (s.planned / s.event.budget) * 100) : 0;
  });
  readonly paidPercent = computed(() => {
    const s = this.summary();
    return s?.event.budget ? Math.min(this.percent(), (s.paid / s.event.budget) * 100) : 0;
  });

  readonly countdown = computed(() => {
    const s = this.summary();
    if (!s) return '';
    const days = s.daysLeft;
    if (s.event.date < todayIsoDate()) return 'já aconteceu';
    if (days === 0) return 'é hoje';
    if (days === 1) return 'é amanhã';
    return `faltam ${days} dias`;
  });

  edit(): void {
    this.dialog.open(EventDialogComponent, { data: this.summary()?.event ?? null, width: '520px', maxWidth: '95vw' });
  }

  async remove(): Promise<void> {
    const s = this.summary();
    if (!s) return;
    const ok = await this.confirm.confirm({
      title: 'Excluir evento?',
      message: s.expenses.length
        ? 'Os gastos continuam em Despesas (com as parcelas como estão), só deixam de estar ligados a este evento.'
        : 'O evento será removido do planejamento.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    this.events.remove(s.event.id).subscribe({
      next: () => {
        this.toast.success('Evento excluído.');
        void this.router.navigate(['/planning']);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
