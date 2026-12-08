import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { AuthService } from './auth.service';

export interface PluggyStatus {
  configured: boolean;
  client_id?: string;
  item_ids?: string[];
  consent_expires_at?: string | null;
  last_sync_at?: string | null;
  last_error?: string | null;
}

export interface PluggyAccount {
  id: string;
  item_id: string;
  type: 'bank' | 'card';
  name: string;
  number: string | null;
  balance: number;
  linked_id: string | null;
}

export interface SyncSummary {
  accounts: number;
  imported: number;
  reconciled: number;
  card_expenses: number;
  errors: string[];
}

@Injectable({ providedIn: 'root' })
export class IntegrationService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  status(): Observable<PluggyStatus> {
    return this.api.get<PluggyStatus>('/integrations/pluggy');
  }

  save(data: { client_id: string; client_secret?: string; item_ids: string[] }): Observable<void> {
    return this.api.put<void>('/integrations/pluggy', data);
  }

  remove(): Observable<void> {
    return this.api.delete<void>('/integrations/pluggy').pipe(switchMap(() => this.auth.loadData()));
  }

  accounts(): Observable<PluggyAccount[]> {
    return this.api.get<PluggyAccount[]>('/integrations/pluggy/accounts');
  }

  link(account: PluggyAccount, target: { target_id: string | null; create?: boolean }): Observable<void> {
    return this.api
      .put<unknown>(`/integrations/pluggy/accounts/${account.id}`, { type: account.type, ...target })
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
