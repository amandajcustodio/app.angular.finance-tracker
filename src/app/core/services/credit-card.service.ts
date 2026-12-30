import { computed, inject, Injectable } from '@angular/core';
import { Observable, of, tap, throwError } from 'rxjs';
import { ApiService } from '../http/api.service';
import { CreditCard } from '../models/credit-card.model';
import { AppStore } from '../repositories/app-store';

export interface CreditCardPayload {
  nickname: string;
  number: number | null;
  limit: number | null;
  bank_id: string | null;
  closing_day: number | null;
  due_day: number | null;
  holder_id: string | null;
}

@Injectable({ providedIn: 'root' })
export class CreditCardService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly cards = computed(() => this.store.creditCards());

  getCards(includeInactive = false): Observable<CreditCard[]> {
    return of(this.store.creditCards().filter((item) => includeInactive || item.active));
  }

  getCardById(id: string): Observable<CreditCard | undefined> {
    return of(this.store.creditCards().find((item) => item.id === id));
  }

  createCard(payload: CreditCardPayload): Observable<CreditCard> {
    const invalid = this.validateDays(payload.closing_day, payload.due_day);
    if (invalid) {
      return throwError(() => invalid);
    }
    return this.api
      .post<CreditCard>('/credit-cards', { ...payload, nickname: payload.nickname.trim() })
      .pipe(tap((card) => this.store.apply({ credit_cards: [card] })));
  }

  updateCard(id: string, payload: Partial<CreditCardPayload> & { active?: boolean }): Observable<CreditCard> {
    const invalid = this.validateDays(payload.closing_day, payload.due_day);
    if (invalid) {
      return throwError(() => invalid);
    }
    const oldHolder = this.store.rawState().credit_cards.find((c) => c.id === id)?.holder_id ?? null;
    return this.api
      .patch<CreditCard>(`/credit-cards/${id}`, { ...payload, nickname: payload.nickname?.trim() })
      .pipe(
        tap((card) => {
          // A API leva junto as compras do cartão que seguiam a pessoa antiga; espelha aqui.
          const newHolder = card.holder_id ?? null;
          const expenses =
            payload.holder_id !== undefined && newHolder !== oldHolder
              ? this.store
                  .rawState()
                  .expenses.filter((e) => e.credit_card_id === id && (e.holder_id ?? null) === oldHolder)
                  .map((e) => ({ ...e, holder_id: newHolder }))
              : [];
          this.store.apply({ credit_cards: [card], expenses });
        }),
      );
  }

  private validateDays(closing?: number | null, due?: number | null): Error | null {
    for (const value of [closing, due]) {
      if (value !== null && value !== undefined && (value < 1 || value > 31)) {
        return new Error('Os dias de fechamento e vencimento devem estar entre 1 e 31.');
      }
    }
    return null;
  }
}
