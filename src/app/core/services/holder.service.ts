import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { Holder } from '../models/planning.model';
import { AppStore } from '../repositories/app-store';
import { AuthService } from './auth.service';

export interface HolderPayload {
  name: string;
  /** Salário mensal esperado; nulo = estimar pelo histórico. */
  monthly_salary: number | null;
  receives_13th: boolean;
}

/** Pessoas da família (titulares de contas, cartões e lançamentos). */
@Injectable({ providedIn: 'root' })
export class HolderService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly holders = this.store.holders;

  create(payload: HolderPayload): Observable<Holder> {
    return this.api
      .post<Holder>('/holders', { ...payload, name: payload.name.trim() })
      .pipe(tap((holder) => this.store.apply({ holders: [holder] })));
  }

  update(id: string, payload: HolderPayload): Observable<Holder> {
    return this.api
      .patch<Holder>(`/holders/${id}`, { ...payload, name: payload.name.trim() })
      .pipe(tap((holder) => this.store.apply({ holders: [holder] })));
  }

  /** Os registros da pessoa viram conjuntos no servidor; recarrega tudo para refletir isso. */
  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/holders/${id}`).pipe(switchMap(() => this.auth.loadData()));
  }
}
