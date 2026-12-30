import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideEllipsis, LucidePlus } from '@lucide/angular';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ExpenseService } from '../../../core/services/expense.service';
import { CategoryService } from '../../../core/services/category.service';
import { CreditCardService } from '../../../core/services/credit-card.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PAGE_SIZE } from '../../../core/constants/app.constants';
import { ExpenseInstallmentView } from '../../../core/models/view-models';
import { ENTRY_TYPE_LABELS, expenseStatusLabel } from '../../../core/utils/labels';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { MoneyDisplayComponent } from '../../../shared/components/money-display/money-display.component';
import { InstallmentBadgeComponent } from '../../../shared/components/installment-badge/installment-badge.component';
import { BrDatePipe } from '../../../core/utils/pipes';
import { SettleDialogComponent, SettleDialogResult } from '../../../shared/components/settle-dialog/settle-dialog.component';
import { FinancialEntryType } from '../../../core/models/financial.types';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { SortHeaderComponent } from '../../../shared/components/sort-header/sort-header.component';
import { TableSort } from '../../../shared/components/sort-header/table-sort';

import { AppStore } from '../../../core/repositories/app-store';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';
@Component({
  selector: 'app-expenses-page',
  imports: [
    HolderChipsComponent,
    RouterLink,
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatMenuModule,
    MatTooltipModule,
    PageHeaderComponent,
    SearchInputComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    MoneyDisplayComponent,
    InstallmentBadgeComponent,
    BrDatePipe,
    SkeletonComponent,
    SortHeaderComponent,
    LucideEllipsis,
    LucidePlus,
  ],
  templateUrl: './expenses.page.html',
})
export class ExpensesPage {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly store = inject(AppStore);
  /** Com o filtro em "Todos", mostra de quem é cada registro. */
  readonly showHolder = computed(() => this.store.holders().length > 0 && this.store.holderFilter() === 'all');
  private readonly eventNames = computed(() => new Map(this.store.events().map((e) => [e.id, e.name])));
  eventName(id: string): string {
    return this.eventNames().get(id) ?? 'Evento';
  }
  readonly categories = inject(CategoryService).categories;
  readonly cards = inject(CreditCardService).cards;

  readonly loading = signal(true);
  readonly search = signal('');
  readonly status = signal<'all' | 'pending' | 'paid' | 'overdue' | 'canceled'>('all');
  readonly type = signal<'all' | FinancialEntryType>('all');
  readonly categoryId = signal('all');
  readonly cardId = signal('all');
  readonly start = signal('');
  readonly end = signal('');
  readonly page = signal(1);
  readonly typeLabels = ENTRY_TYPE_LABELS;

  constructor() {
    this.expenseService.getInstallmentViews().subscribe(() => this.loading.set(false));
  }

  readonly filtered = computed(() => {
    const q = this.search().toLowerCase();
    return this.expenseService.installmentViews().filter((view) => {
      if (q && !view.expense.name.toLowerCase().includes(q)) {
        return false;
      }
      if (this.categoryId() !== 'all' && view.expense.category_id !== this.categoryId()) {
        return false;
      }
      if (this.cardId() !== 'all' && view.expense.credit_card_id !== this.cardId()) {
        return false;
      }
      if (this.type() !== 'all' && view.expense.type !== this.type()) {
        return false;
      }
      if (this.start() && view.installment.due_date < this.start()) {
        return false;
      }
      if (this.end() && view.installment.due_date > this.end()) {
        return false;
      }
      const chip = this.status();
      if (chip === 'overdue') {
        return view.overdue;
      }
      if (chip !== 'all' && view.installment.status !== chip) {
        return false;
      }
      return true;
    });
  });

  /** Ordenação das colunas (clique no cabeçalho; no celular, pelo seletor). */
  readonly sort = new TableSort<ExpenseInstallmentView>({
    name: (v) => v.expense.name,
    category: (v) => v.category?.name,
    installment: (v) => v.installment.installment_number,
    due_date: (v) => v.installment.due_date,
    amount: (v) => Number(v.installment.amount),
    card: (v) => v.creditCard?.nickname,
    status: (v) => this.statusLabel(v),
  });
  readonly sortChoice = computed(() => {
    const s = this.sort.state();
    return s.key ? `${s.key}:${s.dir}` : '';
  });
  chooseSort(value: string): void {
    const [key, dir] = value.split(':');
    this.sort.set((key || null) as never, dir === 'desc' ? 'desc' : 'asc');
    this.page.set(1);
  }
  private readonly sorted = computed(() => this.sort.apply(this.filtered()));

  readonly paged = computed(() => {
    const start = (this.page() - 1) * PAGE_SIZE;
    return this.sorted().slice(start, start + PAGE_SIZE);
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));

  statusLabel(view: ExpenseInstallmentView): string {
    return expenseStatusLabel(view.installment.status, view.overdue);
  }

  tone(view: ExpenseInstallmentView): string {
    return view.overdue ? 'overdue' : view.installment.status;
  }

  clearFilters(): void {
    this.search.set('');
    this.status.set('all');
    this.type.set('all');
    this.categoryId.set('all');
    this.cardId.set('all');
    this.start.set('');
    this.end.set('');
    this.page.set(1);
  }

  async onCheck(view: ExpenseInstallmentView, checked: boolean): Promise<void> {
    if (!checked || view.installment.status !== 'pending') {
      return;
    }
    const result = await this.dialog
      .open(SettleDialogComponent, {
        width: '420px',
        data: {
          title: 'Marcar despesa como paga?',
          subtitle: `${view.expense.name} — Parcela ${view.installment.installment_number}/${view.expense.installment_count}`,
          amount: view.installment.amount,
          confirmLabel: 'Confirmar pagamento',
        },
      })
      .afterClosed()
      .toPromise();
    const settled = result as SettleDialogResult | undefined;
    if (!settled) {
      return;
    }
    this.expenseService.markInstallmentAsPaid(view.installment.id, settled.paymentDate, settled.bankId).subscribe({
      next: () => this.toast.success('Despesa marcada como paga.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  async cancel(view: ExpenseInstallmentView): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Cancelar parcela?',
      message: `${view.expense.name} ${view.installment.installment_number}/${view.expense.installment_count} será cancelada.`,
      confirmLabel: 'Cancelar parcela',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.expenseService.cancelInstallment(view.installment.id).subscribe({
      next: () => this.toast.success('Parcela cancelada.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  async revert(view: ExpenseInstallmentView): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Desfazer pagamento?',
      message: `${view.expense.name} ${view.installment.installment_number}/${view.expense.installment_count} volta a ficar pendente e o valor retorna ao saldo do banco.`,
      confirmLabel: 'Desfazer',
    });
    if (!ok) {
      return;
    }
    this.expenseService.revertInstallment(view.installment.id).subscribe({
      next: () => this.toast.success('Pagamento desfeito.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  open(view: ExpenseInstallmentView): void {
    void this.router.navigate(['/expenses', view.expense.id]);
  }

  prevPage(): void {
    this.page.update((n) => n - 1);
  }

  nextPage(): void {
    this.page.update((n) => n + 1);
  }
}
