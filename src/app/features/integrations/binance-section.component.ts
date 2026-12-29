import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';
import { AppStore } from '../../core/repositories/app-store';
import { ConfirmService } from '../../core/services/confirm.service';
import {
  BinanceIntegration,
  BinanceSyncSummary,
  IntegrationService,
} from '../../core/services/integration.service';
import { ToastService } from '../../core/services/toast.service';
import { HolderSelectComponent } from '../../shared/components/holder-select/holder-select.component';

const KEY_PATTERN = /^[A-Za-z0-9]{16,128}$/;

/** Corretora Binance: saldos de cripto viram investimentos com cotação automática. */
@Component({
  selector: 'app-binance-section',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    HolderSelectComponent,
  ],
  template: `
    <section class="card binance">
      <div class="card-header">
        <h2>Binance</h2>
        @if (accounts().length && (!showForm() || editingId())) {
          <button mat-button type="button" (click)="startNew()">+ Adicionar conta</button>
        }
      </div>
      <p class="muted">
        Seus saldos de cripto (Spot, Financiamento e Simple Earn) viram investimentos do tipo Cripto, com quantidade e
        cotação automática. Compras e vendas aparecem como aportes e resgates.
      </p>

      @for (account of accounts(); track account.id) {
        <div class="integration">
          <div class="integration-head">
            <div>
              <strong>{{ account.name }}</strong>
              <small>
                @if (store.holders().length) {
                  {{ store.holderName(account.holder_id) }} ·
                }
                Chave •••• {{ account.api_key_last4 }}
              </small>
            </div>
            <div class="actions-row">
              <button mat-button type="button" (click)="startEdit(account)">Editar</button>
              <button mat-button type="button" (click)="remove(account)">Remover</button>
            </div>
          </div>
          <div class="status">
            <div>
              <span>Última sincronização</span>
              <strong>{{ account.last_sync_at ? (account.last_sync_at | date: 'dd/MM/yyyy HH:mm') : 'Nunca' }}</strong>
            </div>
          </div>
          @if (account.last_error) {
            <p class="warn">{{ account.last_error }}</p>
          }
        </div>
      }

      @if (accounts().length) {
        <div class="actions-row summary">
          <button mat-flat-button type="button" [disabled]="syncing()" (click)="sync()">
            {{ syncing() ? 'Sincronizando...' : 'Sincronizar Binance' }}
          </button>
          <a mat-button routerLink="/investments">Ver investimentos</a>
        </div>
        @if (lastSummary(); as sum) {
          <p class="summary">
            {{ sum.created }} moeda(s) nova(s) · {{ sum.updated }} atualizada(s) · {{ sum.closed }} encerrada(s)
          </p>
        }
        <p class="muted summary">Também sincroniza sozinha todos os dias, às 08h. Saldos abaixo de R$ 1 são ignorados.</p>
      }

      @if (showForm()) {
        <div class="binance-form">
          @if (!editingId()) {
            @if (accounts().length) {
              <h3>Nova conta Binance</h3>
            }
            <ol>
              <li>No app ou site da Binance, abra <strong>Conta → Gerenciamento de API</strong> e crie uma chave do tipo
                <em>gerada pelo sistema</em>.</li>
              <li>Deixe marcada <strong>apenas “Ativar leitura”</strong>. Não ative saques, transferências nem negociação —
                chaves com essas permissões são recusadas.</li>
              <li>Copie a <strong>API Key</strong> e a <strong>Secret Key</strong> (a Secret só aparece uma vez).</li>
            </ol>
          }
          <form class="form-grid" [formGroup]="form" (ngSubmit)="save()">
            <mat-form-field>
              <mat-label>Nome</mat-label>
              <input matInput formControlName="name" placeholder="Ex.: Binance da Amanda" maxlength="60" />
            </mat-form-field>
            <app-holder-select [control]="form.controls.holder_id" hint="Os investimentos importados ficam com esta pessoa" />
            <mat-form-field class="span-2">
              <mat-label>API Key</mat-label>
              <input matInput formControlName="api_key" autocomplete="off" spellcheck="false" />
              @if (form.controls.api_key.hasError('pattern')) {
                <mat-error>Cole a chave completa, sem espaços.</mat-error>
              }
            </mat-form-field>
            <mat-form-field class="span-2">
              <mat-label>Secret Key</mat-label>
              <input matInput type="password" formControlName="api_secret" autocomplete="off" />
              <mat-hint>
                {{ editingId() ? 'Para trocar a chave, informe a API Key e a Secret Key novas. Em branco mantém a atual.' : 'Fica guardada criptografada e nunca é exibida de volta.' }}
              </mat-hint>
              @if (form.controls.api_secret.hasError('pattern')) {
                <mat-error>Cole a chave completa, sem espaços.</mat-error>
              }
            </mat-form-field>
            <div class="form-actions-row">
              @if (accounts().length) {
                <button mat-button type="button" (click)="cancelForm()">Cancelar</button>
              }
              <button mat-flat-button type="submit" [disabled]="busy()">{{ busy() ? 'Validando...' : 'Salvar' }}</button>
            </div>
          </form>
        </div>
      } @else if (!accounts().length) {
        <button mat-flat-button type="button" (click)="startNew()">Conectar Binance</button>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .binance-form { margin-top: var(--space-5); padding-top: var(--space-5); border-top: 1px solid var(--border); }
    h3 { margin: 0 0 var(--space-3); font-size: 1rem; font-weight: 600; }
    ol {
      margin: 0 0 var(--space-6);
      padding-left: var(--space-5);
      display: grid;
      gap: var(--space-2);
      line-height: 1.55;
      color: var(--text-secondary);
      font-size: 0.9rem;
    }
    ol strong { color: var(--text-primary); font-weight: 600; }
    .integration {
      display: grid; gap: var(--space-3);
      padding: var(--space-4) 0; border-bottom: 1px solid var(--border);
    }
    .integration:last-of-type { border-bottom: 0; }
    .integration-head { display: flex; justify-content: space-between; gap: var(--space-3); align-items: flex-start; flex-wrap: wrap; }
    .integration-head strong { font-size: 1rem; font-weight: 600; }
    .integration-head small { display: block; color: var(--text-secondary); font-size: 0.8125rem; }
    .status span { display: block; color: var(--text-secondary); font-size: 0.8125rem; margin-bottom: var(--space-1); }
    .status strong { font-weight: 600; }
    p.warn {
      margin: 0;
      padding: var(--space-3) var(--space-4);
      color: var(--danger);
      background: var(--danger-soft);
      border-radius: var(--radius-sm);
      font-size: 0.875rem;
    }
    .actions-row { display: flex; gap: var(--space-3); flex-wrap: wrap; align-items: center; }
    .summary { margin: var(--space-4) 0 0; color: var(--text-secondary); font-size: 0.875rem; }
    .summary + .summary { margin-top: var(--space-1); }
    .form-grid .span-2 { grid-column: 1 / -1; }
    .form-actions-row { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: var(--space-3); flex-wrap: wrap; }
    @media (max-width: 720px) {
      .actions-row > * { flex: 1 1 auto; }
    }
  `,
})
export class BinanceSectionComponent implements OnInit {
  private readonly service = inject(IntegrationService);
  readonly store = inject(AppStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);

  readonly accounts = signal<BinanceIntegration[]>([]);
  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly busy = signal(false);
  readonly syncing = signal(false);
  readonly lastSummary = signal<BinanceSyncSummary | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['Binance', [Validators.required, Validators.maxLength(60)]],
    holder_id: this.fb.control<string | null>(null),
    api_key: ['', Validators.pattern(KEY_PATTERN)],
    api_secret: ['', Validators.pattern(KEY_PATTERN)],
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  private async reload(): Promise<void> {
    try {
      this.accounts.set(await firstValueFrom(this.service.binanceList()));
    } catch (err) {
      this.toast.error((err as Error).message);
    }
  }

  private setKeysRequired(required: boolean): void {
    for (const control of [this.form.controls.api_key, this.form.controls.api_secret]) {
      control.setValidators(required ? [Validators.required, Validators.pattern(KEY_PATTERN)] : Validators.pattern(KEY_PATTERN));
      control.updateValueAndValidity();
    }
  }

  startNew(): void {
    this.editingId.set(null);
    this.form.reset({
      name: this.accounts().length ? '' : 'Binance',
      holder_id: this.store.defaultHolderId(),
      api_key: '',
      api_secret: '',
    });
    this.setKeysRequired(true);
    this.showForm.set(true);
  }

  startEdit(account: BinanceIntegration): void {
    this.editingId.set(account.id);
    this.form.reset({ name: account.name, holder_id: account.holder_id, api_key: '', api_secret: '' });
    this.setKeysRequired(false);
    this.showForm.set(true);
  }

  cancelForm(): void {
    this.editingId.set(null);
    this.showForm.set(false);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const api_key = raw.api_key.trim();
    const api_secret = raw.api_secret.trim();
    if (!!api_key !== !!api_secret) {
      this.toast.error('Informe a API Key e a Secret Key juntas.');
      return;
    }
    const payload = {
      name: raw.name.trim(),
      holder_id: raw.holder_id,
      ...(api_key ? { api_key, api_secret } : {}),
    };
    const id = this.editingId();
    this.busy.set(true);
    try {
      await firstValueFrom(id ? this.service.binanceUpdate(id, payload) : this.service.binanceCreate(payload));
      this.editingId.set(null);
      this.showForm.set(false);
      await this.reload();
      if (id) {
        this.toast.success('Conta Binance atualizada.');
      } else {
        this.toast.success('Binance conectada. Importando seus saldos...');
        await this.sync();
      }
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async sync(): Promise<void> {
    this.syncing.set(true);
    try {
      const summary = await firstValueFrom(this.service.binanceSync());
      this.lastSummary.set(summary);
      if (summary.errors.length) {
        this.toast.error(summary.errors[0]);
      } else {
        this.toast.success('Binance sincronizada.');
      }
      await this.reload();
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.syncing.set(false);
    }
  }

  async remove(account: BinanceIntegration): Promise<void> {
    const ok = await this.confirm.confirm({
      title: `Remover a conta "${account.name}"?`,
      message:
        'A chave é apagada e os saldos deixam de ser sincronizados. Os investimentos já importados continuam, com cotação automática.',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await firstValueFrom(this.service.binanceRemove(account.id));
      if (this.editingId() === account.id) this.cancelForm();
      await this.reload();
      this.toast.success('Conta Binance removida.');
    } catch (err) {
      this.toast.error((err as Error).message);
    }
  }
}
