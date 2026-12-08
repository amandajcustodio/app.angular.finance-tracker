import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ExpenseService } from '../../../core/services/expense.service';
import { ToastService } from '../../../core/services/toast.service';
import { CategorySelectComponent } from '../../../shared/components/category-select/category-select.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { CreditCardService } from '../../../core/services/credit-card.service';
import { FinancialEntryType, FinancialFrequency } from '../../../core/models/financial.types';
import { fromJsDate, toDateOnlyString, todayDate } from '../../../core/utils/date.utils';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';

@Component({
  selector: 'app-expense-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    CategorySelectComponent,
    PageHeaderComponent,
  ],
  templateUrl: './expense-form.page.html',
})
export class ExpenseFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly cards = inject(CreditCardService).cards;

  readonly saving = signal(false);
  readonly editId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = !!this.editId && this.route.snapshot.routeConfig?.path?.includes('edit');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    category_id: this.fb.control<string | null>(null, Validators.required),
    type: this.fb.nonNullable.control<FinancialEntryType>('one_time', Validators.required),
    total_amount: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    first_due_date: [new Date(todayDate().year, todayDate().month - 1, todayDate().day), Validators.required],
    installment_count: [1, [Validators.required, Validators.min(1)]],
    frequency: this.fb.control<FinancialFrequency | null>('monthly'),
    credit_card_id: this.fb.control<string | null>(null),
    notes: [''],
  });

  readonly typeValue = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });
  readonly showInstallments = () => this.typeValue() === 'installment';
  readonly showFrequency = () => this.typeValue() === 'fixed';

  constructor() {
    this.form.controls.type.valueChanges.subscribe((type) => {
      if (type === 'one_time') {
        this.form.controls.installment_count.setValue(1);
      }
      if (type === 'fixed' && !this.form.controls.frequency.value) {
        this.form.controls.frequency.setValue('monthly');
      }
    });
    if (this.isEdit && this.editId) {
      const expense = this.expenseService.expenses().find((item) => item.id === this.editId);
      if (expense) {
        this.form.patchValue({
          name: expense.name,
          category_id: expense.category_id,
          type: expense.type,
          total_amount: expense.total_amount,
          installment_count: expense.installment_count,
          frequency: expense.frequency,
          credit_card_id: expense.credit_card_id,
          notes: expense.notes ?? '',
        });
        this.form.controls.total_amount.disable();
        this.form.controls.first_due_date.disable();
        this.form.controls.installment_count.disable();
      }
    }
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const raw = this.form.getRawValue();
    if (this.isEdit && this.editId) {
      this.expenseService
        .updateExpense(this.editId, {
          name: raw.name,
          category_id: raw.category_id!,
          type: raw.type,
          credit_card_id: raw.credit_card_id,
          frequency: raw.frequency,
          notes: raw.notes || null,
        })
        .subscribe({
          next: () => {
            this.form.markAsPristine();
            this.toast.success('Despesa atualizada.');
            void this.router.navigate(['/expenses', this.editId]);
          },
          error: (err: Error) => {
            this.saving.set(false);
            this.toast.error(err.message);
          },
        });
      return;
    }
    this.expenseService
      .createExpense({
        name: raw.name,
        category_id: raw.category_id!,
        type: raw.type,
        total_amount: raw.total_amount,
        first_due_date: toDateOnlyString(fromJsDate(raw.first_due_date)),
        installment_count: raw.installment_count,
        frequency: raw.type === 'fixed' ? (raw.frequency ?? 'monthly') : raw.frequency,
        credit_card_id: raw.credit_card_id,
        notes: raw.notes || null,
      })
      .subscribe({
        next: (expense) => {
          this.form.markAsPristine();
          this.toast.success('Despesa criada com sucesso.');
          void this.router.navigate(['/expenses', expense.id]);
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.toast.error(err.message);
        },
      });
  }
}
