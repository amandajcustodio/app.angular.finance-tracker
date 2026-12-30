import { Component, input } from '@angular/core';
import { LucideArrowDown, LucideArrowUp, LucideChevronsUpDown } from '@lucide/angular';
import { SortDir } from './table-sort';

/** Mínimo que o cabeçalho precisa de um TableSort (qualquer tipo de linha). */
export interface Sortable {
  dirOf(key: string): SortDir | null;
  toggle(key: string): void;
}

/**
 * Cabeçalho de coluna ordenável.
 * Uso: <th [attr.aria-sort]="sort.ariaSort('name')"><app-sort-header [sort]="sort" key="name">Nome</app-sort-header></th>
 */
@Component({
  selector: 'app-sort-header',
  imports: [LucideArrowDown, LucideArrowUp, LucideChevronsUpDown],
  template: `
    <button type="button" class="sort-btn" [class.active]="!!sort().dirOf(key())" (click)="sort().toggle(key())">
      <ng-content />
      @switch (sort().dirOf(key())) {
        @case ('asc') {
          <svg lucideArrowUp [size]="14" aria-hidden="true"></svg>
        }
        @case ('desc') {
          <svg lucideArrowDown [size]="14" aria-hidden="true"></svg>
        }
        @default {
          <svg lucideChevronsUpDown [size]="14" class="idle" aria-hidden="true"></svg>
        }
      }
    </button>
  `,
  styles: `
    :host { display: inline-flex; }
    .sort-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin: 0 0 0 -6px;
      padding: 2px 6px;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-transform: inherit;
      white-space: nowrap;
      cursor: pointer;
    }
    .sort-btn:hover { color: var(--text-primary); background: color-mix(in srgb, var(--text-primary) 8%, transparent); }
    .sort-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
    .sort-btn.active { color: var(--text-primary); }
    .idle { opacity: 0.4; }
    .sort-btn:hover .idle { opacity: 0.8; }
  `,
})
export class SortHeaderComponent {
  readonly sort = input.required<Sortable>();
  readonly key = input.required<string>();
}
