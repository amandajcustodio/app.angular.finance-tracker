import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Investment } from '../../../core/models/investment.model';
import { BrlPipe } from '../../../core/utils/pipes';

/** Atualiza só o valor atual — a ação mais frequente numa carteira. */
@Component({
  selector: 'app-update-value-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule, BrlPipe],
  template: `
    <h2 mat-dialog-title>Atualizar valor</h2>
    <mat-dialog-content>
      <p class="sub">{{ data.name }} · aplicado {{ data.invested_amount | brl }}</p>
      <form class="form-stack" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>Valor atual (R$)</mat-label>
          <input matInput type="number" step="0.01" inputmode="decimal" [formControl]="value" cdkFocusInitial />
          @if (value.invalid && value.touched) {
            <mat-error>Informe um valor igual ou maior que zero.</mat-error>
          }
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="value.invalid" (click)="save()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .sub { margin: 0 0 var(--space-5); color: var(--text-secondary); }
    form { min-width: min(320px, 100%); padding-top: var(--space-1); }
  `,
})
export class UpdateValueDialogComponent {
  readonly data = inject<Investment>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<UpdateValueDialogComponent, number>);
  readonly value = new FormControl<number | null>(this.data.current_value, [Validators.required, Validators.min(0)]);

  save(): void {
    if (this.value.valid && this.value.value !== null) {
      this.ref.close(this.value.value);
    }
  }
}
