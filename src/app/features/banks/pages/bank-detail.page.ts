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
  ],
  templateUrl: './bank-detail.page.html',
})
export class BankDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly banks = inject(BankService);
  private readonly transactions = inject(TransactionService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly id = this.route.snapshot.paramMap.get('id')!;
  readonly saving = signal(false);
  readonly bank = computed(() => this.banks.banks().find((item) => item.id === this.id));
  readonly txs = computed(() =>
    this.transactions.views().filter((item) => item.transaction.bank_id === this.id),
  );
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
  });

  constructor() {
    const bank = this.bank();
    if (bank) {
      this.form.controls.name.setValue(bank.name);
    }
  }

  saveName(): void {
    if (this.form.invalid) {
      return;
    }
    this.saving.set(true);
    this.banks.updateBank(this.id, { name: this.form.controls.name.value }).subscribe({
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
