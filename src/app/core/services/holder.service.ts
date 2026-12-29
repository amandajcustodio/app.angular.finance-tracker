import { inject, Injectable } from '@angular/core';
import { Observable, switchMap, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { Holder } from '../models/planning.model';
import { AppStore } from '../repositories/app-store';
import { AuthService } from './auth.service';

/** Pessoas da família (titulares de contas, cartões e lançamentos). */
@Injectable({ providedIn: 'root' })
export class HolderService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly holders = this.store.holders;

  create(name: string): Observable<Holder> {
    return this.api
      .post<Holder>('/holders', { name: name.trim() })
      .pipe(tap((holder) => this.store.apply({ holders: [holder] })));
  }

  rename(id: string, name: string): Observable<Holder> {
    return this.api
      .patch<Holder>(`/holders/${id}`, { name: name.trim() })
      .pipe(tap((holder) => this.store.apply({ holders: [holder] })));
  }

  /** Os registros da pessoa viram conjuntos no servidor; recarrega tudo para refletir isso. */
  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/holders/${id}`).pipe(switchMap(() => this.auth.loadData()));
  }
}
