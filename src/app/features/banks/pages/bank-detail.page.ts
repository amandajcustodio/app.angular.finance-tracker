import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BankService } from '../../../core/services/bank.service';
import { TransactionService } from '../../../core/services/transaction.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { MoneyDisplayComponent } from '../../../shared/components/money-display/money-display.component';
import { BrDatePipe, BrlPipe } from '../../../core/utils/pipes';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';

@Component({
  selector: 'app-bank-detail-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeaderComponent,
    EmptyStateComponent,
    MoneyDisplayComponent,
    BrDatePipe,
    BrlPipe,
    HolderSelectComponent,
  ],
  templateUrl: './bank-detail.page.html',
})
export class BankDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly banks = inject(BankService);
  private readonly transactions = inject(TransactionService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly store = inject(AppStore);
  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly saving = signal(false);
  readonly bank = computed(() => this.store.rawState().banks.find((item) => item.id === this.id));
  readonly txs = computed(() =>
    this.transactions.views().filter((item) => item.transaction.bank_id === this.id),
  );
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    holder_id: this.fb.control<string | null>(null),
  });

  constructor() {
    const bank = this.bank();
    if (bank) {
      this.form.patchValue({ name: bank.name, holder_id: bank.holder_id ?? null });
    }
  }

  saveName(): void {
    if (this.form.invalid) {
      return;
    }
    this.saving.set(true);
    const { name, holder_id } = this.form.getRawValue();
    this.banks.updateBank(this.id, { name, holder_id }).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success('Banco atualizado.');
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}
