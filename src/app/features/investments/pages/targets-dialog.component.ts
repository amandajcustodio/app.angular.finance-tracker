import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InvestmentType } from '../../../core/models/investment.model';
import { InvestmentService } from '../../../core/services/investment.service';
import { ToastService } from '../../../core/services/toast.service';
import { INVESTMENT_TYPE_LABELS } from '../../../core/utils/labels';

/** Define a alocação ideal (% por tipo). */
@Component({
  selector: 'app-targets-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>Alocação ideal</h2>
    <mat-dialog-content>
      <p class="hint">Quanto de cada tipo você quer na carteira. Deixe em branco o que não usa.</p>
      <div class="rows">
        @for (row of rows; track row.type) {
          <label [for]="'t-' + row.type">{{ labels[row.type] }}</label>
          <mat-form-field>
            <input matInput [id]="'t-' + row.type" type="number" step="1" min="0" max="100" inputmode="decimal" [formControl]="row.control" />
            <span matTextSuffix>%</span>
          </mat-form-field>
        }
      </div>
      <p class="sum" [class.bad]="total() > 100">
        Total: {{ total() }}%
        @if (total() > 100) {
          · passa de 100%
        } @else if (total() < 100) {
          · faltam {{ 100 - total() }}%
        }
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="saving() || total() > 100" (click)="save()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .hint { margin: 0 0 var(--space-4); color: var(--text-secondary); font-size: 0.875rem; }
    .rows { display: grid; grid-template-columns: minmax(0, 1fr) 120px; gap: var(--space-2) var(--space-4); align-items: center; }
    .rows label { font-size: 0.875rem; }
    .sum { margin: var(--space-4) 0 0; font-weight: 600; font-size: 0.875rem; }
    .sum.bad { color: var(--danger); }
  `,
})
export class TargetsDialogComponent {
  readonly ref = inject(MatDialogRef<TargetsDialogComponent>);
  private readonly service = inject(InvestmentService);
  private readonly toast = inject(ToastService);
  readonly labels = INVESTMENT_TYPE_LABELS;
  readonly saving = signal(false);

  readonly rows = (Object.keys(INVESTMENT_TYPE_LABELS) as InvestmentType[]).map((type) => ({
    type,
    control: new FormControl<number | null>(this.service.targets().find((t) => t.type === type)?.percent ?? null, [
      Validators.min(0),
      Validators.max(100),
    ]),
  }));

  private readonly changes = toSignal(
    new FormBuilder().group(Object.fromEntries(this.rows.map((r) => [r.type, r.control]))).valueChanges,
  );
  readonly total = computed(() => {
    this.changes();
    return Math.round(this.rows.reduce((sum, r) => sum + (Number(r.control.value) || 0), 0) * 100) / 100;
  });

  save(): void {
    if (this.rows.some((r) => r.control.invalid)) {
      this.toast.error('Use percentuais entre 0 e 100.');
      return;
    }
    const targets = this.rows
      .filter((r) => Number(r.control.value) > 0)
      .map((r) => ({ type: r.type, percent: Number(r.control.value) }));
    this.saving.set(true);
    this.service.saveTargets(targets).subscribe({
      next: () => {
        this.toast.success('Alocação ideal salva.');
        this.ref.close(true);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}
