import { Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { BankService } from '../../../core/services/bank.service';

@Component({
  selector: 'app-bank-select',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" class="full">
      <mat-label>{{ label() }}</mat-label>
      <mat-select [formControl]="control()" [required]="required()">
        @if (!required()) {
          <mat-option [value]="null">Nenhum</mat-option>
        }
        @for (bank of banks(); track bank.id) {
          <mat-option [value]="bank.id">{{ bank.name }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
})
export class BankSelectComponent {
  private readonly bankService = inject(BankService);
  readonly control = input.required<FormControl<string | null>>();
  readonly label = input('Banco');
  readonly required = input(false);
  readonly includeInactive = input(false);
  readonly banks = computed(() =>
    this.bankService.banks().filter((bank) => this.includeInactive() || bank.active),
  );
}
