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
  PluggyStatus,
  SyncSummary,
} from '../../core/services/integration.service';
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
    BrlPipe,
  ],
  templateUrl: './integrations.page.html',
  styles: `
    .sections { display: grid; gap: 1rem; max-width: 820px; }
    h2 { margin: 0 0 0.35rem; font-size: 1.05rem; }
    ol { margin: 0.25rem 0 0; padding-left: 1.2rem; line-height: 1.6; color: var(--text-secondary); }
    .status { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
    .status span { display: block; color: var(--text-secondary); font-size: 0.8rem; }
    .warn { color: var(--danger); }
    .account { display: grid; grid-template-columns: 1fr minmax(200px, 260px); gap: 0.75rem; align-items: center;
      padding: 0.75rem 0; border-bottom: 1px solid var(--border); }
    .account:last-child { border-bottom: 0; }
    .account small { color: var(--text-secondary); display: block; }
    .actions-row { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: center; }
    .summary { margin-top: 0.75rem; color: var(--text-secondary); }
    @media (max-width: 600px) { .account { grid-template-columns: 1fr; } }
  `,
})
export class IntegrationsPage implements OnInit {
  private readonly service = inject(IntegrationService);
  private readonly store = inject(AppStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly fb = inject(FormBuilder);

  readonly CREATE = CREATE;
  readonly NONE = NONE;
  readonly status = signal<PluggyStatus | null>(null);
  readonly accounts = signal<PluggyAccount[]>([]);
  readonly busy = signal(false);
  readonly syncing = signal(false);
  readonly lastSummary = signal<SyncSummary | null>(null);
  readonly banks = computed(() => this.store.banks().filter((b) => b.active));
  readonly cards = computed(() => this.store.creditCards().filter((c) => c.active));
  readonly consentSoon = computed(() => {
    const exp = this.status()?.consent_expires_at;
    return !!exp && new Date(exp).getTime() - Date.now() < 30 * 86_400_000;
  });

  readonly form = this.fb.nonNullable.group({
    client_id: ['', [Validators.required, Validators.maxLength(64)]],
    client_secret: ['', Validators.maxLength(200)],
    item_ids: ['', Validators.required],
  });

  async ngOnInit(): Promise<void> {
    await this.reload();
  }

  async reload(): Promise<void> {
    const status = await firstValueFrom(this.service.status());
    this.status.set(status);
    if (status.configured) {
      this.form.patchValue({ client_id: status.client_id ?? '', item_ids: (status.item_ids ?? []).join('\n') });
      try {
        this.accounts.set(await firstValueFrom(this.service.accounts()));
      } catch (err) {
        this.toast.error((err as Error).message);
      }
    }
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
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.service.save({ client_id: raw.client_id.trim(), client_secret: raw.client_secret.trim() || undefined, item_ids }),
      );
      this.form.controls.client_secret.reset('');
      this.toast.success('Integração salva. Agora vincule as contas abaixo.');
      await this.reload();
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
      this.accounts.set(await firstValueFrom(this.service.accounts()));
      this.toast.success(value === NONE ? 'Conta desvinculada.' : 'Conta vinculada.');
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
      } else {
        this.toast.success('Sincronização concluída.');
      }
      this.status.set(await firstValueFrom(this.service.status()));
    } catch (err) {
      this.toast.error((err as Error).message);
    } finally {
      this.syncing.set(false);
    }
  }

  async remove(): Promise<void> {
    const ok = await this.confirm.confirm({
      title: 'Remover integração?',
      message: 'As credenciais são apagadas e as contas desvinculadas. As movimentações já importadas continuam.',
      confirmLabel: 'Remover',
      danger: true,
    });
    if (!ok) {
      return;
    }
    await firstValueFrom(this.service.remove());
    this.accounts.set([]);
    this.form.reset();
    await this.reload();
    this.toast.success('Integração removida.');
  }
}
