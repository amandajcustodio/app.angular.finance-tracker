import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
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
import { addMonthsKeepingDay, fromJsDate, frequencyToMonths, toDateOnlyString, todayDate } from '../../../core/utils/date.utils';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';
import { BrDatePipe } from '../../../core/utils/pipes';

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
    HolderSelectComponent,
    BrDatePipe,
  ],
  templateUrl: './expense-form.page.html',
})
export class ExpenseFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AppStore);
  readonly cards = inject(CreditCardService).cards;
  /** Evento pré-selecionado ao chegar por "Adicionar despesa" no planejamento. */
  private readonly eventFromUrl = this.route.snapshot.queryParamMap.get('event');
  readonly events = computed(() =>
    [...this.store.events()]
      .filter((e) => e.active || e.id === this.form.controls.event_id.value)
      .sort((a, b) => a.date.localeCompare(b.date)),
  );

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
    /** Fixa: último vencimento. Vazio = repete por 24 ocorrências. */
    end_date: this.fb.control<Date | null>(null),
    credit_card_id: this.fb.control<string | null>(null),
    holder_id: this.fb.control<string | null>(this.store.defaultHolderId()),
    event_id: this.fb.control<string | null>(
      this.eventFromUrl && this.store.events().some((e) => e.id === this.eventFromUrl) ? this.eventFromUrl : null,
    ),
    notes: [''],
  });

  readonly backLink = computed(() => (this.eventFromUrl ? ['/planning/events', this.eventFromUrl] : ['/expenses']));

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
    this.form.controls.type.valueChanges.subscribe((type) => {
      if (type === 'one_time') {
        this.form.controls.installment_count.setValue(1);
      }
      if (type === 'fixed' && !this.form.controls.frequency.value) {
        this.form.controls.frequency.setValue('monthly');
      }
    });
    // Compra no cartão de uma pessoa: sugere a mesma pessoa.
    this.form.controls.credit_card_id.valueChanges.subscribe((cardId) => {
      const card = this.store.rawState().credit_cards.find((c) => c.id === cardId);
      if (card?.holder_id && !this.form.controls.holder_id.dirty) {
        this.form.controls.holder_id.setValue(card.holder_id);
      }
    });
    if (this.eventFromUrl && !this.isEdit) {
      const event = this.store.events().find((e) => e.id === this.eventFromUrl);
      if (event) {
        const [y, m, d] = event.date.split('-').map(Number);
        this.form.controls.first_due_date.setValue(new Date(y, m - 1, d));
      }
    }
    if (this.isEdit && this.editId) {
      const expense = this.store.rawState().expenses.find((item) => item.id === this.editId);
      if (expense) {
        this.form.patchValue({
          name: expense.name,
          category_id: expense.category_id,
          type: expense.type,
          total_amount: expense.total_amount,
          installment_count: expense.installment_count,
          frequency: expense.frequency,
          credit_card_id: expense.credit_card_id,
          holder_id: expense.holder_id ?? null,
          event_id: expense.event_id ?? null,
          notes: expense.notes ?? '',
        });
        this.form.controls.total_amount.disable();
        this.form.controls.first_due_date.disable();
        this.form.controls.installment_count.disable();
        this.originalType = expense.type;
        {
          const last = this.store
            .rawState()
            .expense_installments.filter((p) => p.expense_id === expense.id && p.status !== 'canceled')
            .reduce<string | null>((max, p) => (!max || p.due_date > max ? p.due_date : max), null);
          this.originalEnd = last;
          if (last && expense.type === 'fixed') {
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
      this.expenseService
        .updateExpense(this.editId, {
          name: raw.name,
          category_id: raw.category_id!,
          type: raw.type,
          credit_card_id: raw.credit_card_id,
          holder_id: raw.holder_id,
          event_id: raw.event_id,
          frequency: raw.frequency,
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
              ? this.expenseService.setEndDate(this.editId!, end)
              : of(undefined);
          }),
        )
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
        end_date: raw.type === 'fixed' && raw.end_date ? toDateOnlyString(fromJsDate(raw.end_date)) : null,
        credit_card_id: raw.credit_card_id,
        holder_id: raw.holder_id,
        event_id: raw.event_id,
        notes: raw.notes || null,
      })
      .subscribe({
        next: (expense) => {
          this.form.markAsPristine();
          this.toast.success('Despesa criada com sucesso.');
          void this.router.navigate(
            this.eventFromUrl && raw.event_id === this.eventFromUrl
              ? ['/planning/events', raw.event_id]
              : ['/expenses', expense.id],
          );
        },
        error: (err: Error) => {
          this.saving.set(false);
          this.toast.error(err.message);
        },
      });
  }
}
