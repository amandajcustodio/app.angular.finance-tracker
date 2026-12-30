import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, Observable, reduce, switchMap, tap } from 'rxjs';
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
  /** A API parou por tempo antes de importar tudo; chamar de novo continua. */
  partial?: boolean;
}

/** Chamadas seguidas quando a importação é grande (histórico de 12 meses). */
const MAX_SYNC_ROUNDS = 12;

/** Conta Binance (chave somente leitura). A chave e o secret nunca voltam da API. */
export interface BinanceIntegration {
  id: string;
  name: string;
  holder_id: string | null;
  api_key_last4: string;
  last_sync_at: string | null;
  last_error: string | null;
}

export interface BinanceIntegrationPayload {
  name: string;
  holder_id: string | null;
  api_key?: string;
  api_secret?: string;
}

export interface BinanceSyncSummary {
  integrations: number;
  created: number;
  updated: number;
  closed: number;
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

  /** Sincroniza; se a API avisar que parou no meio (partial), continua até terminar. */
  sync(): Observable<SyncSummary> {
    const round = () => this.api.post<SyncSummary>('/integrations/pluggy/sync');
    const empty: SyncSummary = { accounts: 0, imported: 0, reconciled: 0, card_expenses: 0, bank_entries: 0, investments: 0, errors: [] };
    let summary: SyncSummary;
    return round().pipe(
      expand((s, i) => (s.partial && !s.errors.length && i < MAX_SYNC_ROUNDS - 1 ? round() : EMPTY)),
      reduce<SyncSummary, SyncSummary>(
        (acc, s) => ({
          accounts: s.accounts,
          imported: acc.imported + s.imported,
          reconciled: acc.reconciled + s.reconciled,
          card_expenses: acc.card_expenses + s.card_expenses,
          bank_entries: (acc.bank_entries ?? 0) + (s.bank_entries ?? 0),
          investments: (acc.investments ?? 0) + (s.investments ?? 0),
          errors: s.errors,
          partial: s.partial,
        }),
        empty,
      ),
      tap((s) => (summary = s)),
      switchMap(() => this.auth.loadData()),
      switchMap(async () => summary),
    );
  }

  binanceList(): Observable<BinanceIntegration[]> {
    return this.api.get<BinanceIntegration[]>('/integrations/binance');
  }

  binanceCreate(data: BinanceIntegrationPayload): Observable<BinanceIntegration> {
    return this.api.post<BinanceIntegration>('/integrations/binance', data);
  }

  binanceUpdate(id: string, data: Partial<BinanceIntegrationPayload>): Observable<BinanceIntegration> {
    return this.api.patch<BinanceIntegration>(`/integrations/binance/${id}`, data);
  }

  binanceRemove(id: string): Observable<void> {
    return this.api.delete<void>(`/integrations/binance/${id}`).pipe(switchMap(() => this.auth.loadData()));
  }

  binanceSync(): Observable<BinanceSyncSummary> {
    let summary: BinanceSyncSummary;
    return this.api.post<BinanceSyncSummary>('/integrations/binance/sync').pipe(
      tap((s) => (summary = s)),
      switchMap(() => this.auth.loadData()),
      switchMap(async () => summary),
    );
  }
}
