import { computed, inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { Bank } from '../models/bank.model';
import { AppStore } from '../repositories/app-store';
import { addMoney } from '../utils/money.utils';

export interface CreateBankPayload {
  name: string;
  initial_balance: number;
  holder_id: string | null;
}

@Injectable({ providedIn: 'root' })
export class BankService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly banks = computed(() => this.store.banks());

  getBanks(includeInactive = false): Observable<Bank[]> {
    return of(this.store.banks().filter((bank) => includeInactive || bank.active));
  }

  getBankById(id: string): Observable<Bank | undefined> {
    return of(this.store.banks().find((item) => item.id === id));
  }

  createBank(payload: CreateBankPayload): Observable<Bank> {
    return this.api
      .post<Bank>('/banks', {
        name: payload.name.trim(),
        initial_balance: payload.initial_balance,
        holder_id: payload.holder_id,
      })
      .pipe(tap((bank) => this.store.apply({ banks: [bank] })));
  }

  updateBank(id: string, data: { name?: string; active?: boolean; holder_id?: string | null }): Observable<Bank> {
    const oldHolder = this.store.rawState().banks.find((b) => b.id === id)?.holder_id ?? null;
    return this.api.patch<Bank>(`/banks/${id}`, data).pipe(
      tap((bank) => {
        // A API leva junto os investimentos do banco que seguiam a pessoa antiga; espelha aqui.
        const newHolder = bank.holder_id ?? null;
        const investments =
          data.holder_id !== undefined && newHolder !== oldHolder
            ? this.store
                .rawState()
                .investments.filter((i) => i.bank_id === id && (i.holder_id ?? null) === oldHolder)
                .map((i) => ({ ...i, holder_id: newHolder }))
            : [];
        this.store.apply({ banks: [bank], investments });
      }),
    );
  }

  totalBalance(includeInactive = false): number {
    return this.store
      .banks()
      .filter((bank) => includeInactive || bank.active)
      .reduce((sum, bank) => addMoney(sum, bank.current_balance), 0);
  }
}
