import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InvestmentGoal, InvestmentType } from '../../../core/models/investment.model';
import { InvestmentService } from '../../../core/services/investment.service';
import { ToastService } from '../../../core/services/toast.service';
import { fromJsDate, parseDateOnly, toDateOnlyString } from '../../../core/utils/date.utils';
import { INVESTMENT_TYPE_LABELS } from '../../../core/utils/labels';

/** Cria ou edita uma meta de investimento. */
@Component({
  selector: 'app-goal-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar meta' : 'Nova meta' }}</h2>
    <mat-dialog-content>
      <form class="form-stack" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field>
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" placeholder="Ex.: Reserva de emergência" cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Valor-alvo (R$)</mat-label>
          <input matInput type="number" step="0.01" inputmode="decimal" formControlName="target_amount" />
          @if (form.controls.target_amount.touched && form.controls.target_amount.invalid) {
            <mat-error>Informe um valor maior que zero.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Prazo (opcional)</mat-label>
          <input matInput [matDatepicker]="picker" formControlName="target_date" />
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-datepicker #picker />
          <mat-hint>Com prazo, o app mostra quanto aportar por mês.</mat-hint>
        </mat-form-field>
        <p class="hint">Vincule investimentos à meta no cadastro de cada um.</p>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (data) {
        <button mat-button type="button" class="danger" (click)="archive()">Excluir meta</button>
        <span style="flex: 1"></span>
      }
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="saving()" (click)="save()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    form { min-width: min(360px, 100%); padding-top: var(--space-1); }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--text-secondary); }
    .danger { color: var(--danger); }
  `,
})
export class GoalDialogComponent {
  readonly data = inject<InvestmentGoal | null>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<GoalDialogComponent>);
  private readonly service = inject(InvestmentService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control(this.data?.name ?? '', [Validators.required, Validators.maxLength(80)]),
    target_amount: this.fb.control<number | null>(this.data?.target_amount ?? null, [Validators.required, Validators.min(0.01)]),
    target_date: this.fb.control<Date | null>(
      this.data?.target_date
        ? (({ year, month, day }) => new Date(year, month - 1, day))(parseDateOnly(this.data.target_date))
        : null,
    ),
  });

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload = {
      name: v.name.trim(),
      target_amount: v.target_amount!,
      target_date: v.target_date ? toDateOnlyString(fromJsDate(v.target_date)) : null,
    };
    this.saving.set(true);
    const request = this.data ? this.service.updateGoal(this.data.id, payload) : this.service.createGoal(payload);
    request.subscribe({
      next: () => {
        this.toast.success(this.data ? 'Meta atualizada.' : 'Meta criada.');
        this.ref.close(true);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }

  archive(): void {
    if (!this.data) return;
    this.service.updateGoal(this.data.id, { active: false }).subscribe({
      next: () => {
        this.toast.success('Meta excluída.');
        this.ref.close(true);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}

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
