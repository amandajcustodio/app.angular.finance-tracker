import { computed, inject, Injectable } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { StateChanges } from '../models/app-state.model';
import { Expense } from '../models/expense.model';
import { ExpenseInstallment } from '../models/expense-installment.model';
import { PlannedEvent } from '../models/planning.model';
import { AppStore } from '../repositories/app-store';
import { todayIsoDate } from '../utils/date.utils';
import { addMoney } from '../utils/money.utils';

export interface EventPayload {
  name: string;
  date: string;
  budget: number | null;
  notes: string | null;
}

export interface EventSummary {
  event: PlannedEvent;
  expenses: { expense: Expense; installments: ExpenseInstallment[] }[];
  /** Total previsto (parcelas não canceladas). */
  planned: number;
  paid: number;
  pending: number;
  /** Orçamento − previsto (negativo = estourou). */
  remaining: number | null;
  /** Próximo vencimento pendente das despesas do evento. */
  nextDue: string | null;
  daysLeft: number;
}

/**
 * Eventos futuros. As despesas de um evento são despesas comuns (com event_id),
 * então já aparecem como pendentes em Despesas, no dashboard e na previsão de saldo.
 * Os totais do evento consideram a família inteira, independentemente do filtro de pessoa.
 */
@Injectable({ providedIn: 'root' })
export class EventService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly summaries = computed<EventSummary[]>(() => {
    const raw = this.store.rawState();
    const today = todayIsoDate();
    return [...this.store.events()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((event) => {
        const expenses = raw.expenses
          .filter((e) => e.event_id === event.id && e.active)
          .map((expense) => ({
            expense,
            installments: raw.expense_installments
              .filter((p) => p.expense_id === expense.id && p.status !== 'canceled')
              .sort((a, b) => a.due_date.localeCompare(b.due_date)),
          }));
        const all = expenses.flatMap((e) => e.installments);
        const planned = all.reduce((sum, p) => addMoney(sum, p.amount), 0);
        const paid = all.filter((p) => p.status === 'paid').reduce((sum, p) => addMoney(sum, p.amount), 0);
        const pendingList = all.filter((p) => p.status === 'pending').sort((a, b) => a.due_date.localeCompare(b.due_date));
        return {
          event,
          expenses,
          planned,
          paid,
          pending: pendingList.reduce((sum, p) => addMoney(sum, p.amount), 0),
          remaining: event.budget === null ? null : event.budget - planned,
          nextDue: pendingList[0]?.due_date ?? null,
          daysLeft: Math.round((Date.parse(`${event.date}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 86_400_000),
        };
      });
  });

  readonly activeSummaries = computed(() => this.summaries().filter((s) => s.event.active));

  create(payload: EventPayload): Observable<PlannedEvent> {
    return this.api
      .post<PlannedEvent>('/events', { ...payload, name: payload.name.trim() })
      .pipe(tap((event) => this.store.apply({ events: [event] })));
  }

  update(id: string, payload: Partial<EventPayload> & { active?: boolean }): Observable<PlannedEvent> {
    return this.api
      .patch<PlannedEvent>(`/events/${id}`, payload)
      .pipe(tap((event) => this.store.apply({ events: [event] })));
  }

  remove(id: string): Observable<StateChanges> {
    return this.api.delete<StateChanges>(`/events/${id}`).pipe(tap((changes) => this.store.apply(changes)));
  }
}
