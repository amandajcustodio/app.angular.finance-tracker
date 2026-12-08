import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BankSelectComponent } from '../bank-select/bank-select.component';
import { formatCurrency } from '../../../core/utils/money.utils';
import { fromJsDate, toDateOnlyString } from '../../../core/utils/date.utils';

export interface SettleDialogData {
  title: string;
  subtitle: string;
  amount: number;
  confirmLabel: string;
}

export interface SettleDialogResult {
  paymentDate: string;
  bankId: string;
}

@Component({
  selector: 'app-settle-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    ReactiveFormsModule,
    BankSelectComponent,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <p class="sub">{{ data.subtitle }}</p>
      <p class="amount">{{ formatCurrency(data.amount) }}</p>
      <form [formGroup]="form" class="form-stack">
        <mat-form-field>
          <mat-label>Data</mat-label>
          <input matInput [matDatepicker]="picker" formControlName="date" />
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-datepicker #picker />
        </mat-form-field>
        <app-bank-select [control]="bankCtrl" [required]="true" />
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="form.invalid" (click)="confirm()">
        {{ data.confirmLabel }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .sub { margin: 0; color: var(--text-secondary); }
    .amount {
      font-size: 1.5rem; font-weight: 650; letter-spacing: -0.02em;
      margin: var(--space-1) 0 var(--space-5);
      font-variant-numeric: tabular-nums;
    }
    form { min-width: min(360px, 100%); padding-top: var(--space-1); }
  `,
})
export class SettleDialogComponent {
  readonly data = inject<SettleDialogData>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<SettleDialogComponent, SettleDialogResult>);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.nonNullable.group({
    date: [new Date(), Validators.required],
    bankId: this.fb.control<string | null>(null, Validators.required),
  });

  readonly bankCtrl = this.form.controls.bankId;
  readonly formatCurrency = formatCurrency;

  confirm(): void {
    const date = this.form.controls.date.value;
    const bankId = this.form.controls.bankId.value;
    if (!date || !bankId) {
      return;
    }
    this.ref.close({
      paymentDate: toDateOnlyString(fromJsDate(date)),
      bankId,
    });
  }
}
