import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InvestmentGoal } from '../../core/models/investment.model';
import { PlannedEvent } from '../../core/models/planning.model';
import { ConfirmService } from '../../core/services/confirm.service';
import { EventService } from '../../core/services/event.service';
import { InvestmentService } from '../../core/services/investment.service';
import { ToastService } from '../../core/services/toast.service';
import { fromJsDate, parseDateOnly, toDateOnlyString, todayIsoDate } from '../../core/utils/date.utils';
import { BrlPipe } from '../../core/utils/pipes';
import {
  longMonthLabel,
  monthlyNeeded,
  monthlyRate,
  monthStart,
  monthsToReach,
  monthsUntil,
} from '../../core/utils/planning.utils';

const toJsDate = (iso: string | null | undefined) => {
  if (!iso) return null;
  const { year, month, day } = parseDateOnly(iso);
  return new Date(year, month - 1, day);
};
const toIso = (date: Date | null) => (date ? toDateOnlyString(fromJsDate(date)) : null);

/** Cria ou edita uma meta, com prévia da previsão enquanto se digita. */
@Component({
  selector: 'app-goal-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, ReactiveFormsModule, BrlPipe],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar meta' : 'Nova meta' }}</h2>
    <mat-dialog-content>
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field class="span-2">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" placeholder="Ex.: Reserva de emergência, Viagem" cdkFocusInitial />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Valor-alvo</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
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
        </mat-form-field>
        <mat-form-field>
          <mat-label>Já guardado</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" step="0.01" min="0" inputmode="decimal" formControlName="saved_amount" />
          <mat-hint>Fora dos investimentos vinculados</mat-hint>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Aporte mensal planejado</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" step="0.01" min="0" inputmode="decimal" formControlName="monthly_contribution" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Rentabilidade esperada</mat-label>
          <input matInput type="number" step="0.1" min="0" max="100" inputmode="decimal" formControlName="expected_rate" />
          <span matTextSuffix>% a.a.</span>
          @if (form.controls.expected_rate.invalid) {
            <mat-error>Entre 0 e 100%.</mat-error>
          }
        </mat-form-field>
        <div class="linked">
          <span>Investimentos vinculados</span>
          <strong>{{ linkedValue() | brl }}</strong>
        </div>
      </form>
      @if (preview(); as p) {
        <div class="preview" [class.warn]="p.tone === 'warn'" [class.ok]="p.tone === 'ok'">
          <strong>{{ p.title }}</strong>
          @if (p.detail) {
            <span>{{ p.detail }}</span>
          }
        </div>
      }
      <p class="hint">Vincule investimentos à meta no cadastro de cada aplicação — o valor atual deles entra no progresso.</p>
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
    form { padding-top: var(--space-1); }
    .linked {
      display: flex; flex-direction: column; justify-content: center; gap: 2px;
      padding: 0 var(--space-1); font-size: 0.8125rem; color: var(--text-secondary);
    }
    .linked strong { color: var(--text-primary); font-size: 1rem; font-variant-numeric: tabular-nums; }
    .preview {
      display: flex; flex-direction: column; gap: 2px; margin-top: var(--space-4);
      padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm);
      background: var(--surface-muted); font-size: 0.875rem;
    }
    .preview span { color: var(--text-secondary); }
    .preview.ok { background: var(--success-soft); }
    .preview.ok strong { color: var(--success); }
    .preview.warn { background: var(--pending-soft); }
    .preview.warn strong { color: var(--warning); }
    .hint { margin: var(--space-3) 0 0; font-size: 0.8125rem; color: var(--text-secondary); }
    .danger { color: var(--danger); }
  `,
})
export class GoalDialogComponent {
  readonly data = inject<InvestmentGoal | null>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<GoalDialogComponent>);
  private readonly service = inject(InvestmentService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control(this.data?.name ?? '', [Validators.required, Validators.maxLength(80)]),
    target_amount: this.fb.control<number | null>(this.data?.target_amount ?? null, [Validators.required, Validators.min(0.01)]),
    target_date: this.fb.control<Date | null>(toJsDate(this.data?.target_date)),
    saved_amount: this.fb.control<number | null>(this.data?.saved_amount ?? null, [Validators.min(0)]),
    monthly_contribution: this.fb.control<number | null>(this.data?.monthly_contribution ?? null, [Validators.min(0)]),
    expected_rate: this.fb.control<number | null>(this.data?.expected_rate ?? null, [Validators.min(0), Validators.max(100)]),
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly linkedValue = computed(() =>
    this.data
      ? this.service
          .active()
          .filter((i) => i.goal_id === this.data!.id)
          .reduce((sum, i) => sum + i.current_value, 0)
      : 0,
  );

  readonly preview = computed(() => {
    const v = this.value();
    const target = Number(v.target_amount) || 0;
    if (target <= 0) return null;
    const current = this.linkedValue() + (Number(v.saved_amount) || 0);
    const monthly = Number(v.monthly_contribution) || 0;
    const rate = monthlyRate(Number(v.expected_rate) || 0);
    const today = todayIsoDate();
    if (current >= target) return { tone: 'ok', title: 'Meta já atingida 🎉', detail: '' };
    const months = monthsToReach(current, target, monthly, rate);
    const deadline = toIso(v.target_date ?? null);
    const needed = deadline ? monthlyNeeded(current, target, rate, Math.max(1, monthsUntil(today, deadline))) : null;
    const neededText = needed !== null ? `Para chegar no prazo: ${formatBrl(needed)}/mês.` : '';
    if (months === null) {
      return {
        tone: 'warn',
        title: monthly > 0 ? 'Neste ritmo a meta leva mais de 50 anos' : 'Informe um aporte mensal para ver a previsão',
        detail: neededText,
      };
    }
    const reach = monthStart(today, months);
    const late = deadline ? reach > monthStart(deadline, 0) : false;
    return {
      tone: late ? 'warn' : 'ok',
      title: `Previsão: ${longMonthLabel(reach)} (${months} ${months === 1 ? 'mês' : 'meses'})`,
      detail: late ? `Depois do prazo. ${neededText}` : neededText,
    };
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
      target_date: toIso(v.target_date),
      saved_amount: v.saved_amount ?? 0,
      monthly_contribution: v.monthly_contribution ?? null,
      expected_rate: v.expected_rate ?? null,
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

  async archive(): Promise<void> {
    if (!this.data) return;
    const ok = await this.confirm.confirm({
      title: 'Excluir meta?',
      message: 'Os investimentos vinculados continuam na carteira, só deixam de contar para esta meta.',
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    this.service.updateGoal(this.data.id, { active: false }).subscribe({
      next: () => {
        this.toast.success('Meta excluída.');
        this.ref.close(true);
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}

/** Cria ou edita um evento futuro (viagem, casamento, festa…). */
@Component({
  selector: 'app-event-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Editar evento' : 'Novo evento' }}</h2>
    <mat-dialog-content>
      <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
        <mat-form-field class="span-2">
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" placeholder="Ex.: Viagem de férias, Aniversário" cdkFocusInitial />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <mat-error>Informe o nome do evento.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Data do evento</mat-label>
          <input matInput [matDatepicker]="picker" formControlName="date" />
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-datepicker #picker />
          @if (form.controls.date.touched && form.controls.date.invalid) {
            <mat-error>Informe a data.</mat-error>
          }
        </mat-form-field>
        <mat-form-field>
          <mat-label>Orçamento (opcional)</mat-label>
          <span matTextPrefix>R$&nbsp;</span>
          <input matInput type="number" step="0.01" min="0" inputmode="decimal" formControlName="budget" />
        </mat-form-field>
        <mat-form-field class="span-2">
          <mat-label>Observações</mat-label>
          <textarea matInput rows="2" formControlName="notes"></textarea>
        </mat-form-field>
      </form>
      <p class="hint">Depois de salvar, adicione os gastos do evento: eles entram em Despesas como pendentes, com o vencimento que você informar.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Cancelar</button>
      <button mat-flat-button type="button" [disabled]="saving()" (click)="save()">Salvar</button>
    </mat-dialog-actions>
  `,
  styles: `
    form { padding-top: var(--space-1); }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--text-secondary); }
  `,
})
export class EventDialogComponent {
  readonly data = inject<PlannedEvent | null>(MAT_DIALOG_DATA);
  readonly ref = inject(MatDialogRef<EventDialogComponent, PlannedEvent | undefined>);
  private readonly service = inject(EventService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly saving = signal(false);

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control(this.data?.name ?? '', [Validators.required, Validators.maxLength(120)]),
    date: this.fb.control<Date | null>(toJsDate(this.data?.date), Validators.required),
    budget: this.fb.control<number | null>(this.data?.budget ?? null, [Validators.min(0.01)]),
    notes: this.fb.nonNullable.control(this.data?.notes ?? ''),
  });

  save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload = {
      name: v.name.trim(),
      date: toIso(v.date)!,
      budget: v.budget || null,
      notes: v.notes.trim() || null,
    };
    this.saving.set(true);
    const request = this.data ? this.service.update(this.data.id, payload) : this.service.create(payload);
    request.subscribe({
      next: (event) => {
        this.toast.success(this.data ? 'Evento atualizado.' : 'Evento criado.');
        this.ref.close(event);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}

function formatBrl(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
