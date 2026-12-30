import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { AppStore } from '../../core/repositories/app-store';
import { ConfirmService } from '../../core/services/confirm.service';
import {
  IntegrationService,
  PluggyAccount,
  PluggyIntegration,
  SyncSummary,
} from '../../core/services/integration.service';
import { BinanceSectionComponent } from './binance-section.component';
import { HolderSelectComponent } from '../../shared/components/holder-select/holder-select.component';
import { ToastService } from '../../core/services/toast.service';
import { BrlPipe } from '../../core/utils/pipes';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';

const CREATE = '__create__';
const NONE = '__none__';

@Component({
  selector: 'app-integrations-page',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    PageHeaderComponent,
    HolderSelectComponent,
    BinanceSectionComponent,
    BrlPipe,
  ],
  templateUrl: './integrations.page.html',
  styles: `
    .sections { display: grid; gap: var(--space-5); max-width: 820px; }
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
    .status {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: var(--space-4);
      padding-bottom: var(--space-5);
      margin-bottom: var(--space-5);
      border-bottom: 1px solid var(--border);
    }
    .status span { display: block; color: var(--text-secondary); font-size: 0.8125rem; margin-bottom: var(--space-1); }
    .status strong { font-weight: 600; }
    .warn { color: var(--danger); }
    p.warn {
      margin: 0 0 var(--space-4);
      padding: var(--space-3) var(--space-4);
      background: var(--danger-soft);
      border-radius: var(--radius-sm);
      font-size: 0.875rem;
    }
    .account {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(200px, 260px);
      gap: var(--space-3) var(--space-4);
      align-items: center;
      padding: var(--space-3) 0;
      border-bottom: 1px solid var(--border);
    }
    .account:last-of-type { border-bottom: 0; padding-bottom: 0; }
    .account strong { font-weight: 600; }
    .account small { color: var(--text-secondary); display: block; font-size: 0.8125rem; }
    .actions-row { display: flex; gap: var(--space-3); flex-wrap: wrap; align-items: center; }
    .summary { margin: var(--space-4) 0 0; color: var(--text-secondary); font-size: 0.875rem; }
    .summary + .summary { margin-top: var(--space-1); }
    .integration {
      display: grid; gap: var(--space-3);
      padding: var(--space-4) 0; border-bottom: 1px solid var(--border);
    }
    .integration:first-of-type { padding-top: 0; }
    .integration:last-of-type { border-bottom: 0; padding-bottom: 0; }
    .integration-head { display: flex; justify-content: space-between; gap: var(--space-3); align-items: flex-start; flex-wrap: wrap; }
    .integration-head strong { font-size: 1rem; }
    .integration-head small { display: block; color: var(--text-secondary); font-size: 0.8125rem; }
    .integration .status { padding-bottom: 0; margin-bottom: 0; border-bottom: 0; }
    .integration p.warn { margin: 0; }
    .group-title {
      margin: var(--space-5) 0 0; font-size: 0.75rem; font-weight: 600; text-transform: uppercase;
      letter-spacing: 0.04em; color: var(--text-secondary);
    }
    .group-title:first-of-type { margin-top: var(--space-2); }
    .form-grid .span-2 { grid-column: 1 / -1; }
    .form-actions-row { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: var(--space-3); flex-wrap: wrap; }
    @media (max-width: 720px) {
      .sections { gap: var(--space-4); }
      .account { grid-template-columns: minmax(0, 1fr); }
      .actions-row > * { flex: 1 1 auto; }
    }
  `,
})
export class IntegrationsPage implements OnInit {
  private readonly service = inject(IntegrationService);
  readonly store = inject(AppStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);

  readonly CREATE = CREATE;
  readonly NONE = NONE;
  readonly loaded = signal(false);
  readonly integrations = signal<PluggyIntegration[]>([]);
  readonly accounts = signal<PluggyAccount[]>([]);
  readonly accountErrors = signal<string[]>([]);
  readonly busy = signal(false);
  readonly syncing = signal(false);
  readonly lastSummary = signal<SyncSummary | null>(null);
  /** null = formulário de nova integração; id = editando aquela integração. */
  readonly editingId = signal<string | null>(null);
  readonly showForm = signal(false);
  // Vincular contas mostra todos os bancos/cartões da família, independentemente do filtro.
  readonly banks = computed(() => this.store.rawState().banks.filter((b) => b.active));
  readonly cards = computed(() => this.store.rawState().credit_cards.filter((c) => c.active));
  readonly editing = computed(() => this.integrations().find((i) => i.id === this.editingId()) ?? null);

  /** Contas agrupadas por integração, na ordem das integrações. */
  readonly groups = computed(() =>
    this.integrations()
      .map((integration) => ({
        integration,
        accounts: this.accounts().filter((a) => a.integration_id === integration.id),
      }))
      .filter((g) => g.accounts.length),
  );

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    holder_id: this.fb.control<string | null>(null),
    client_id: ['', [Validators.required, Validators.maxLength(64)]],
    client_secret: ['', Validators.maxLength(200)],
    item_ids: ['', Validators.required],
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    try {
      const list = await firstValueFrom(this.service.list());
      this.integrations.set(list);
      this.showForm.set(!list.length);
      if (list.length) {
        await this.reloadAccounts();
      } else {
        this.accounts.set([]);
        this.startNew();
      }
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.loaded.set(true);
    }
  }

  private async reloadAccounts(): Promise<void> {
    const result = await firstValueFrom(this.service.accounts());
    this.accounts.set(result.accounts);
    this.accountErrors.set(result.errors);
  }

  consentSoon(integration: PluggyIntegration): boolean {
    const exp = integration.consent_expires_at;
    return !!exp && new Date(exp).getTime() - Date.now() < 30 * 86_400_000;
  }

  startNew(): void {
    this.editingId.set(null);
    this.form.reset({
      name: this.integrations().length ? '' : 'Principal',
      holder_id: this.store.defaultHolderId(),
      client_id: '',
      client_secret: '',
      item_ids: '',
    });
    this.form.controls.client_secret.setValidators([Validators.required, Validators.maxLength(200)]);
    this.form.controls.client_secret.updateValueAndValidity();
    this.showForm.set(true);
  }

  startEdit(integration: PluggyIntegration): void {
    this.editingId.set(integration.id);
    this.form.reset({
      name: integration.name,
      holder_id: integration.holder_id,
      client_id: integration.client_id,
      client_secret: '',
      item_ids: integration.item_ids.join('\n'),
    });
    this.form.controls.client_secret.setValidators(Validators.maxLength(200));
    this.form.controls.client_secret.updateValueAndValidity();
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
    const item_ids = raw.item_ids
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      name: raw.name.trim(),
      holder_id: raw.holder_id,
      client_id: raw.client_id.trim(),
      client_secret: raw.client_secret.trim() || undefined,
      item_ids,
    };
    const id = this.editingId();
    this.busy.set(true);
    try {
      await firstValueFrom(id ? this.service.update(id, payload) : this.service.create(payload));
      this.toast.success(id ? 'Integração atualizada.' : 'Integração salva. Agora vincule as contas abaixo.');
      this.editingId.set(null);
      await this.reload();
      this.showForm.set(false);
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  selection(account: PluggyAccount): string {
    return account.linked_id ?? NONE;
  }

  async link(account: PluggyAccount, value: string): Promise<void> {
    try {
      await firstValueFrom(
        this.service.link(
          account,
          value === CREATE ? { target_id: null, create: true } : { target_id: value === NONE ? null : value },
        ),
      );
      await this.reloadAccounts();
      if (value === NONE) {
        this.toast.success('Conta desvinculada.');
      } else {
        // Já importa os lançamentos e investimentos, sem esperar a sincronização diária.
        this.toast.success('Conta vinculada. Buscando os dados…');
        if (!this.syncing()) await this.sync();
      }
    } catch (err) {
      this.toast.error((err as Error).message);
    }
  }

  async sync(): Promise<void> {
    this.syncing.set(true);
    try {
      const summary = await firstValueFrom(this.service.sync());
      this.lastSummary.set(summary);
      if (summary.errors.length) {
        this.toast.error(summary.errors[0]);
      } else if (summary.partial) {
        this.toast.success('Parte do histórico foi importada. Sincronize de novo para continuar.');
      } else {
        this.toast.success('Sincronização concluída.');
      }
      this.integrations.set(await firstValueFrom(this.service.list()));
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.syncing.set(false);
    }
  }

  async remove(integration: PluggyIntegration): Promise<void> {
    const ok = await this.confirm.confirm({
      title: `Remover a integração "${integration.name}"?`,
      message:
        'As credenciais são apagadas e só as contas desta integração são desvinculadas. As movimentações já importadas continuam.',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) {
      return;
    }
    try {
      await firstValueFrom(this.service.remove(integration.id));
      if (this.editingId() === integration.id) this.cancelForm();
      await this.reload();
      this.toast.success('Integração removida.');
    } catch (err) {
      this.toast.error((err as Error).message);
    }
  }
}
