import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideEllipsis, LucidePlus } from '@lucide/angular';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialog } from '@angular/material/dialog';
import { IncomeService } from '../../../core/services/income.service';
import { CategoryService } from '../../../core/services/category.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { PAGE_SIZE } from '../../../core/constants/app.constants';
import { IncomeInstallmentView } from '../../../core/models/view-models';
import { incomeStatusLabel } from '../../../core/utils/labels';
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
  selector: 'app-incomes-page',
  imports: [
    HolderChipsComponent,
    RouterLink,
    FormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatSelectModule,
    MatMenuModule,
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
  templateUrl: './incomes.page.html',
})
export class IncomesPage {
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  readonly store = inject(AppStore);
  /** Com o filtro em "Todos", mostra de quem é cada registro. */
  readonly showHolder = computed(() => this.store.holders().length > 0 && this.store.holderFilter() === 'all');
  readonly categories = inject(CategoryService).categories;
  readonly loading = signal(true);
  readonly search = signal('');
  readonly status = signal<'all' | 'pending' | 'received' | 'overdue' | 'canceled'>('all');
  readonly type = signal<'all' | FinancialEntryType>('all');
  readonly categoryId = signal('all');
  readonly page = signal(1);

  constructor() {
    this.incomeService.getInstallmentViews().subscribe(() => this.loading.set(false));
  }

  readonly filtered = computed(() => {
    const q = this.search().toLowerCase();
    return this.incomeService.installmentViews().filter((view) => {
      if (q && !view.income.name.toLowerCase().includes(q)) {
        return false;
      }
      if (this.categoryId() !== 'all' && view.income.category_id !== this.categoryId()) {
        return false;
      }
      if (this.type() !== 'all' && view.income.type !== this.type()) {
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
  readonly sort = new TableSort<IncomeInstallmentView>({
    name: (v) => v.income.name,
    category: (v) => v.category?.name,
    installment: (v) => v.installment.installment_number,
    due_date: (v) => v.installment.due_date,
    amount: (v) => Number(v.installment.amount),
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

  statusLabel(view: IncomeInstallmentView): string {
    return incomeStatusLabel(view.installment.status, view.overdue);
  }

  async onCheck(view: IncomeInstallmentView, checked: boolean): Promise<void> {
    if (!checked || view.installment.status !== 'pending') {
      return;
    }
    const result = (await this.dialog
      .open(SettleDialogComponent, {
        width: '420px',
        data: {
          title: 'Confirmar recebimento?',
          subtitle: view.income.name,
          amount: view.installment.amount,
          confirmLabel: 'Confirmar',
        },
      })
      .afterClosed()
      .toPromise()) as SettleDialogResult | undefined;
    if (!result) {
      return;
    }
    this.incomeService
      .markInstallmentAsReceived(view.installment.id, result.paymentDate, result.bankId)
      .subscribe({
        next: () => this.toast.success('Receita recebida com sucesso.'),
        error: (err: Error) => this.toast.error(err.message),
      });
  }

  async revert(view: IncomeInstallmentView): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Desfazer recebimento?',
      message: `${view.income.name} volta a ficar pendente e o valor sai do saldo do banco.`,
      confirmLabel: 'Desfazer',
    });
    if (!ok) {
      return;
    }
    this.incomeService.revertInstallment(view.installment.id).subscribe({
      next: () => this.toast.success('Recebimento desfeito.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  async cancel(view: IncomeInstallmentView): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Cancelar parcela?',
      message: `${view.income.name} será cancelada.`,
      confirmLabel: 'Cancelar parcela',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.incomeService.cancelInstallment(view.installment.id).subscribe({
      next: () => this.toast.success('Parcela cancelada.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  open(view: IncomeInstallmentView): void {
    void this.router.navigate(['/incomes', view.income.id]);
  }

  prevPage(): void {
    this.page.update((n) => n - 1);
  }

  nextPage(): void {
    this.page.update((n) => n + 1);
  }
}
