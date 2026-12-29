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
import { ExpenseService } from '../../../core/services/expense.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { BrDatePipe, BrlPipe, EntryTypeLabelPipe, FrequencyLabelPipe } from '../../../core/utils/pipes';
import { expenseStatusLabel } from '../../../core/utils/labels';
import { InstallmentUpdateScope } from '../../../core/models/financial.types';
import { fromJsDate, parseDateOnly, toDateOnlyString } from '../../../core/utils/date.utils';
import { BankSelectComponent } from '../../../shared/components/bank-select/bank-select.component';
import { ExpenseInstallmentView } from '../../../core/models/view-models';

import { AppStore } from '../../../core/repositories/app-store';
@Component({
  selector: 'app-expense-detail-page',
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
    FrequencyLabelPipe,
    BankSelectComponent,
  ],
  templateUrl: './expense-detail.page.html',
})
export class ExpenseDetailPage {
  readonly store = inject(AppStore);
  private readonly route = inject(ActivatedRoute);
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly selectedId = signal<string | null>(null);
  readonly saving = signal(false);

  readonly expense = computed(() => this.store.rawState().expenses.find((item) => item.id === this.id));
  readonly event = computed(() => {
    const id = this.expense()?.event_id;
    return id ? (this.store.events().find((e) => e.id === id) ?? null) : null;
  });
  readonly views = computed(() => this.expenseService.getViewsByExpenseId(this.id));
  readonly selected = computed(() => this.views().find((item) => item.installment.id === this.selectedId()) ?? null);

  readonly form = this.fb.group({
    amount: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    due_date: [new Date(), Validators.required],
    bank_id: this.fb.control<string | null>(null),
    status: this.fb.nonNullable.control<'pending' | 'paid' | 'canceled'>('pending'),
    scope: this.fb.nonNullable.control<InstallmentUpdateScope>('current'),
  });

  select(view: ExpenseInstallmentView): void {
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

  statusLabel(view: ExpenseInstallmentView): string {
    return expenseStatusLabel(view.installment.status, view.overdue);
  }

  saveInstallment(): void {
    const selected = this.selected();
    if (!selected || this.form.invalid) {
      return;
    }
    this.saving.set(true);
    const value = this.form.getRawValue();
    this.expenseService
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
      title: 'Excluir despesa?',
      message: 'Parcelas pendentes serão canceladas. Parcelas já pagas e movimentações bancárias continuam no histórico.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) {
      return;
    }
    this.expenseService.deleteExpense(this.id).subscribe({
      next: () => {
        this.toast.success('Despesa excluída.');
        void this.router.navigate(['/expenses']);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
