import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Holder } from '../../core/models/planning.model';
import { AppStore } from '../../core/repositories/app-store';
import { ConfirmService } from '../../core/services/confirm.service';
import { HolderService } from '../../core/services/holder.service';
import { ToastService } from '../../core/services/toast.service';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

/** Pessoas da família: cada conta, cartão e lançamento pode pertencer a uma delas (ou ser conjunto). */
@Component({
  selector: 'app-holders-page',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, EmptyStateComponent, PageHeaderComponent],
  template: `
    <app-page-header title="Pessoas" subtitle="Organize as contas de cada pessoa da casa e veja os totais de cada um e do casal" />

    <section class="card">
      <h2>{{ editingId() ? 'Renomear pessoa' : 'Nova pessoa' }}</h2>
      <form class="holder-form" [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field>
          <mat-label>Nome</mat-label>
          <input matInput formControlName="name" placeholder="Ex.: Amanda" maxlength="60" />
        </mat-form-field>
        <div class="actions">
          @if (editingId()) {
            <button mat-button type="button" (click)="cancelEdit()">Cancelar</button>
          }
          <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
            {{ saving() ? 'Salvando...' : editingId() ? 'Salvar' : 'Adicionar pessoa' }}
          </button>
        </div>
      </form>
      <p class="hint">
        Ao cadastrar pessoas, aparece um filtro no topo do app (Todos, cada pessoa ou Conjunta) e um campo
        "Pessoa" nos bancos, cartões, despesas, receitas e investimentos. Registros sem pessoa são da conta conjunta.
      </p>
    </section>

    <section class="card">
      <h2>Pessoas cadastradas</h2>
      @if (!rows().length) {
        <app-empty-state title="Nenhuma pessoa cadastrada" message="Adicione você e quem divide as finanças com você." />
      } @else {
        <div class="list">
          @for (row of rows(); track row.holder.id) {
            <div class="list-item" [class.editing]="editingId() === row.holder.id">
              <span class="who">
                <span class="avatar" aria-hidden="true">{{ row.holder.name.charAt(0) }}</span>
                <span>
                  <span class="name">{{ row.holder.name }}</span>
                  <small>{{ row.summary }}</small>
                </span>
              </span>
              <span class="item-actions">
                <button mat-button type="button" (click)="edit(row.holder)">Renomear</button>
                <button mat-button type="button" class="danger" (click)="remove(row.holder)">Remover</button>
              </span>
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .holder-form {
      display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-3); align-items: center; max-width: 640px;
    }
    .actions { display: flex; gap: var(--space-2); }
    .hint { margin: var(--space-2) 0 0; color: var(--text-secondary); font-size: 0.8125rem; max-width: 70ch; }
    .who { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
    .who small { display: block; color: var(--text-secondary); font-size: 0.8125rem; }
    .avatar {
      width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; flex: none;
      background: var(--avatar-bg); color: var(--avatar-fg); font-weight: 600; font-size: 0.875rem; text-transform: uppercase;
    }
    .list-item.editing { background: var(--primary-soft); margin: 0 calc(-1 * var(--space-3)); padding-inline: var(--space-3); border-radius: var(--radius-sm); }
    .danger { color: var(--danger); }
    @media (max-width: 720px) {
      .holder-form { grid-template-columns: minmax(0, 1fr); }
      .actions > * { flex: 1; }
    }
  `,
})
export class HoldersPage {
  private readonly service = inject(HolderService);
  private readonly store = inject(AppStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly form = this.fb.nonNullable.group({ name: ['', [Validators.required, Validators.maxLength(60)]] });

  readonly rows = computed(() => {
    const s = this.store.rawState();
    return this.store.holders().map((holder) => {
      const count = (list: { holder_id?: string | null; active?: boolean }[]) =>
        list.filter((x) => x.holder_id === holder.id && x.active !== false).length;
      const parts = [
        plural(count(s.banks), 'banco', 'bancos'),
        plural(count(s.credit_cards), 'cartão', 'cartões'),
        plural(count(s.expenses), 'despesa', 'despesas'),
        plural(count(s.incomes), 'receita', 'receitas'),
        plural(count(s.investments), 'investimento', 'investimentos'),
      ].filter(Boolean);
      return { holder, summary: parts.length ? parts.join(' · ') : 'Nada vinculado ainda' };
    });
  });

  edit(holder: Holder): void {
    this.editingId.set(holder.id);
    this.form.setValue({ name: holder.name });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({ name: '' });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const id = this.editingId();
    const name = this.form.getRawValue().name;
    this.saving.set(true);
    (id ? this.service.rename(id, name) : this.service.create(name)).subscribe({
      next: () => {
        this.saving.set(false);
        this.cancelEdit();
        this.toast.success(id ? 'Pessoa atualizada.' : 'Pessoa adicionada.');
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }

  async remove(holder: Holder): Promise<void> {
    const ok = await this.confirm.confirm({
      title: `Remover ${holder.name}?`,
      message: 'Nada é apagado: bancos, cartões e lançamentos desta pessoa passam a ser da conta conjunta.',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) return;
    this.service.remove(holder.id).subscribe({
      next: () => {
        if (this.editingId() === holder.id) this.cancelEdit();
        this.toast.success('Pessoa removida.');
      },
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}

function plural(n: number, one: string, many: string): string {
  return n ? `${n} ${n === 1 ? one : many}` : '';
}
