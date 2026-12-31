import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { IncomeService } from '../../../core/services/income.service';
import { ToastService } from '../../../core/services/toast.service';
import { CategorySelectComponent } from '../../../shared/components/category-select/category-select.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { FinancialEntryType, FinancialFrequency } from '../../../core/models/financial.types';
import { addMonthsKeepingDay, fromJsDate, frequencyToMonths, toDateOnlyString, todayDate } from '../../../core/utils/date.utils';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';

@Component({
  selector: 'app-income-form-page',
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
    HolderSelectComponent,
  ],
  templateUrl: './income-form.page.html',
})
export class IncomeFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AppStore);
  readonly saving = signal(false);
  readonly editId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = !!this.editId && !!this.route.snapshot.routeConfig?.path?.includes('edit');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    category_id: this.fb.control<string | null>(null, Validators.required),
    type: this.fb.nonNullable.control<FinancialEntryType>('one_time', Validators.required),
    total_amount: this.fb.nonNullable.control(0, [Validators.required, Validators.min(0.01)]),
    first_due_date: [new Date(todayDate().year, todayDate().month - 1, todayDate().day), Validators.required],
    installment_count: [1, [Validators.required, Validators.min(1)]],
    frequency: this.fb.control<FinancialFrequency | null>('monthly'),
    /** Fixa: último vencimento. Vazio = repete por 24 ocorrências. */
    end_date: this.fb.control<Date | null>(null),
    holder_id: this.fb.control<string | null>(this.store.defaultHolderId()),
    notes: [''],
  });

  readonly typeValue = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });
  readonly showInstallments = () => this.typeValue() === 'installment';
  readonly showFrequency = () => this.typeValue() === 'fixed';
  /** Último vencimento atual da fixa em edição (AAAA-MM-DD). */
  private originalEnd: string | null = null;
  private originalType: FinancialEntryType | null = null;
  readonly showEndDate = () => this.showFrequency();

  constructor() {
    if (this.isEdit && this.editId) {
      const income = this.store.rawState().incomes.find((item) => item.id === this.editId);
      if (income) {
        this.form.patchValue({
          name: income.name,
          category_id: income.category_id,
          type: income.type,
          total_amount: income.total_amount,
          installment_count: income.installment_count,
          frequency: income.frequency,
          holder_id: income.holder_id ?? null,
          notes: income.notes ?? '',
        });
        this.form.controls.total_amount.disable();
        this.form.controls.first_due_date.disable();
        this.form.controls.installment_count.disable();
        this.originalType = income.type;
        {
          const last = this.store
            .rawState()
            .income_installments.filter((p) => p.income_id === income.id && p.status !== 'canceled')
            .reduce<string | null>((max, p) => (!max || p.due_date > max ? p.due_date : max), null);
          this.originalEnd = last;
          if (last && income.type === 'fixed') {
            const [y, m, d] = last.split('-').map(Number);
            this.form.controls.end_date.setValue(new Date(y, m - 1, d));
          }
        }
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
      this.incomeService
        .updateIncome(this.editId, {
          name: raw.name,
          category_id: raw.category_id!,
          type: raw.type,
          frequency: raw.frequency,
          holder_id: raw.holder_id,
          notes: raw.notes || null,
        })
        .pipe(
          switchMap(() => {
            // Virou fixa sem data final: repete 24 vezes a partir do vencimento atual, como na criação.
            const converting = this.originalType !== 'fixed' && raw.type === 'fixed';
            const end = raw.end_date
              ? toDateOnlyString(fromJsDate(raw.end_date))
              : converting && this.originalEnd
                ? addMonthsKeepingDay(this.originalEnd, 23 * frequencyToMonths(raw.frequency ?? 'monthly'))
                : null;
            return raw.type === 'fixed' && end && end !== this.originalEnd
              ? this.incomeService.setEndDate(this.editId!, end)
              : of(undefined);
          }),
        )
        .subscribe({
          next: () => {
            this.form.markAsPristine();
            this.toast.success('Receita atualizada.');
            void this.router.navigate(['/incomes', this.editId]);
          },
          error: (err: Error) => {
            this.saving.set(false);
            this.toast.error(err.message);
          },
        });
      return;
    }
    this.incomeService
      .createIncome({
        name: raw.name,
        category_id: raw.category_id!,
        type: raw.type,
        total_amount: raw.total_amount,
        first_due_date: toDateOnlyString(fromJsDate(raw.first_due_date)),
        installment_count: raw.installment_count,
        frequency: raw.type === 'fixed' ? (raw.frequency ?? 'monthly') : raw.frequency,
        end_date: raw.type === 'fixed' && raw.end_date ? toDateOnlyString(fromJsDate(raw.end_date)) : null,
        holder_id: raw.holder_id,
        notes: raw.notes || null,
      })
      .subscribe({
        next: (income) => {
          this.form.markAsPristine();
          this.toast.success('Receita criada com sucesso.');
          void this.router.navigate(['/incomes', income.id]);
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.toast.error(err.message);
        },
      });
  }
}
