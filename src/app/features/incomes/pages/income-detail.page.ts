import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmService } from '../../../core/services/confirm.service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatRadioModule } from '@angular/material/radio';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { IncomeService } from '../../../core/services/income.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { BrDatePipe, BrlPipe, EntryTypeLabelPipe } from '../../../core/utils/pipes';
import { incomeStatusLabel } from '../../../core/utils/labels';
import { InstallmentUpdateScope } from '../../../core/models/financial.types';
import { fromJsDate, parseDateOnly, toDateOnlyString } from '../../../core/utils/date.utils';
import { BankSelectComponent } from '../../../shared/components/bank-select/bank-select.component';
import { IncomeInstallmentView } from '../../../core/models/view-models';

import { AppStore } from '../../../core/repositories/app-store';
@Component({
  selector: 'app-income-detail-page',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    MatButtonModule,
    MatRadioModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    PageHeaderComponent,
    StatusBadgeComponent,
    BrDatePipe,
    BrlPipe,
    EntryTypeLabelPipe,
    BankSelectComponent,
  ],
  templateUrl: './income-detail.page.html',
})
export class IncomeDetailPage {
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly selectedId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly income = computed(() => this.store.rawState().incomes.find((item) => item.id === this.id));
  readonly views = computed(() => this.incomeService.getViewsByIncomeId(this.id));
  readonly selected = computed(() => this.views().find((item) => item.installment.id === this.selectedId()) ?? null);
  readonly form = this.fb.group({
    amount: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    due_date: [new Date(), Validators.required],
    bank_id: this.fb.control<string | null>(null),
    status: this.fb.nonNullable.control<'pending' | 'received' | 'canceled'>('pending'),
    scope: this.fb.nonNullable.control<InstallmentUpdateScope>('current'),
  });

  select(view: IncomeInstallmentView): void {
    this.selectedId.set(view.installment.id);
    const due = parseDateOnly(view.installment.due_date);
    this.form.patchValue({
      amount: view.installment.amount,
      due_date: new Date(due.year, due.month - 1, due.day),
      bank_id: view.installment.bank_id,
      status: view.installment.status,
      scope: 'current',
    });
  }

  statusLabel(view: IncomeInstallmentView): string {
    return incomeStatusLabel(view.installment.status, view.overdue);
  }

  saveInstallment(): void {
    const selected = this.selected();
    if (!selected || this.form.invalid) {
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    this.incomeService
      .updateInstallment(
        selected.installment.id,
        {
          amount: value.amount,
          due_date: toDateOnlyString(fromJsDate(value.due_date!)),
          bank_id: value.bank_id,
          status: value.status,
        },
        value.scope,
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.toast.success('Parcela atualizada.');
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.toast.error(err.message);
        },
      });
  }

  async remove(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Excluir receita?',
      message: 'Parcelas pendentes serão canceladas. Parcelas já pagas e movimentações bancárias continuam no histórico.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.incomeService.deleteIncome(this.id).subscribe({
      next: () => {
        this.toast.success('Receita excluída.');
        void this.router.navigate(['/incomes']);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
