import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { TransactionService } from '../../../core/services/transaction.service';
import { BankService } from '../../../core/services/bank.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { MoneyDisplayComponent } from '../../../shared/components/money-display/money-display.component';
import { BrDatePipe } from '../../../core/utils/pipes';
import { BankTransactionType } from '../../../core/models/bank-transaction.model';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';

@Component({
  selector: 'app-transactions-page',
  imports: [
    HolderChipsComponent,
    FormsModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    PageHeaderComponent,
    EmptyStateComponent,
    MoneyDisplayComponent,
    BrDatePipe,
  ],
  templateUrl: './transactions.page.html',
})
export class TransactionsPage {
  private readonly service = inject(TransactionService);
  readonly banks = inject(BankService).banks;
  readonly bankId = signal('all');
  readonly type = signal<'all' | BankTransactionType>('all');
  readonly start = signal('');
  readonly end = signal('');

  readonly filtered = computed(() =>
    this.service.views().filter((view) => {
      if (this.bankId() !== 'all' && view.transaction.bank_id !== this.bankId()) {
        return false;
      }
      if (this.type() !== 'all' && view.transaction.type !== this.type()) {
        return false;
      }
      const date = view.transaction.transaction_date.slice(0, 10);
      if (this.start() && date < this.start()) {
        return false;
      }
      if (this.end() && date > this.end()) {
        return false;
      }
      return true;
    }),
  );
}
