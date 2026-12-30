import { Component, inject } from '@angular/core';
import { LucideUsers } from '@lucide/angular';
import { AppStore, HolderFilter } from '../../../core/repositories/app-store';

/**
 * Filtro por pessoa no topo das telas. É o mesmo filtro da barra superior:
 * escolher aqui muda todas as telas. Só aparece quando há pessoas cadastradas.
 */
@Component({
  selector: 'app-holder-chips',
  imports: [LucideUsers],
  template: `
    @if (store.holders().length) {
      <div class="holder-chips" role="group" aria-label="Filtrar por pessoa">
        <span class="label"><svg lucideUsers [size]="14" aria-hidden="true"></svg>Pessoa</span>
        <button type="button" class="chip" [class.active]="store.holderFilter() === 'all'" [attr.aria-pressed]="store.holderFilter() === 'all'" (click)="set('all')">
          Todos
        </button>
        @for (holder of store.holders(); track holder.id) {
          <button type="button" class="chip" [class.active]="store.holderFilter() === holder.id" [attr.aria-pressed]="store.holderFilter() === holder.id" (click)="set(holder.id)">
            {{ holder.name }}
          </button>
        }
        <button type="button" class="chip" [class.active]="store.holderFilter() === 'joint'" [attr.aria-pressed]="store.holderFilter() === 'joint'" (click)="set('joint')">
          Conjunta
        </button>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .holder-chips {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-5);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .holder-chips::-webkit-scrollbar { display: none; }
    .label {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-right: var(--space-1);
      color: var(--text-secondary);
      font-size: 0.75rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
    .chip { flex-shrink: 0; height: 30px; white-space: nowrap; }
  `,
})
export class HolderChipsComponent {
  readonly store = inject(AppStore);

  set(value: HolderFilter): void {
    this.store.setHolderFilter(value);
  }
}
