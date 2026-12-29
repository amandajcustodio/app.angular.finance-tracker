import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { AuthService } from './auth.service';

/** Uma integração Meu Pluggy (credenciais de uma pessoa). O secret nunca volta da API. */
export interface PluggyIntegration {
  id: string;
  name: string;
  holder_id: string | null;
  client_id: string;
  item_ids: string[];
  consent_expires_at: string | null;
  last_sync_at: string | null;
  last_error: string | null;
}

export interface PluggyIntegrationPayload {
  name: string;
  holder_id: string | null;
  client_id: string;
  client_secret?: string;
  item_ids: string[];
}

export interface PluggyAccount {
  id: string;
  item_id: string;
  integration_id: string;
  integration_name: string;
  type: 'bank' | 'card';
  name: string;
  number: string | null;
  balance: number;
  linked_id: string | null;
}

export interface PluggyAccounts {
  accounts: PluggyAccount[];
  /** Integrações que não responderam (as outras continuam listadas). */
  errors: string[];
}

export interface SyncSummary {
  accounts: number;
  imported: number;
  reconciled: number;
  card_expenses: number;
  /** Despesas/receitas criadas a partir das transações da conta. */
  bank_entries?: number;
  investments?: number;
  errors: string[];
}

@Injectable({ providedIn: 'root' })
export class IntegrationService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  list(): Observable<PluggyIntegration[]> {
    return this.api.get<PluggyIntegration[]>('/integrations/pluggy');
  }

  create(data: PluggyIntegrationPayload): Observable<PluggyIntegration> {
    return this.api.post<PluggyIntegration>('/integrations/pluggy', data);
  }

  update(id: string, data: Partial<PluggyIntegrationPayload>): Observable<PluggyIntegration> {
    return this.api.patch<PluggyIntegration>(`/integrations/pluggy/${id}`, data);
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/integrations/pluggy/${id}`).pipe(switchMap(() => this.auth.loadData()));
  }

  accounts(): Observable<PluggyAccounts> {
    return this.api.get<PluggyAccounts>('/integrations/pluggy/accounts');
  }

  link(account: PluggyAccount, target: { target_id: string | null; create?: boolean }): Observable<void> {
    return this.api
      .put<unknown>(`/integrations/pluggy/accounts/${account.id}`, {
        integration_id: account.integration_id,
        type: account.type,
        ...target,
      })
      .pipe(switchMap(() => this.auth.loadData()));
  }

  sync(): Observable<SyncSummary> {
    let summary: SyncSummary;
    return this.api.post<SyncSummary>('/integrations/pluggy/sync').pipe(
      tap((s) => (summary = s)),
      switchMap(() => this.auth.loadData()),
      switchMap(async () => summary),
    );
  }
}
