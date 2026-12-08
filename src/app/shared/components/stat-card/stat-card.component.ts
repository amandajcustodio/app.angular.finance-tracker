import { Component, input } from '@angular/core';
import { BrlPipe } from '../../../core/utils/pipes';

@Component({
  selector: 'app-stat-card',
  imports: [BrlPipe],
  template: `
    <article class="card stat" [class]="'tone-' + tone()">
      <div class="icon-wrap" aria-hidden="true">
        <ng-content />
      </div>
      <p class="label">{{ label() }}</p>
      <p class="value">{{ value() | brl }}</p>
      @if (hint()) {
        <p class="hint">{{ hint() }}</p>
      }
    </article>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .stat { height: 100%; box-sizing: border-box; padding: var(--space-5); }
    .icon-wrap {
      width: 36px; height: 36px; border-radius: var(--radius-sm);
      display: grid; place-items: center;
      background: var(--surface-muted);
      margin-bottom: var(--space-4);
      color: var(--text-secondary);
    }
    .tone-success .icon-wrap { background: var(--success-soft); color: var(--success); }
    .tone-danger .icon-wrap { background: var(--danger-soft); color: var(--danger); }
    .tone-primary .icon-wrap { background: var(--primary-soft); color: var(--primary); }
    .label { margin: 0; color: var(--text-secondary); font-size: 0.875rem; font-weight: 500; }
    .value {
      margin: var(--space-1) 0 0;
      font-size: 1.5rem; font-weight: 650; letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .hint { margin: var(--space-2) 0 0; font-size: 0.8125rem; color: var(--text-secondary); }
    /* No celular os cards ficam empilhados: ícone ao lado para ocupar menos altura */
    @media (max-width: 600px) {
      .stat { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--space-4); align-items: center; }
      .icon-wrap { grid-row: 1 / span 3; margin: 0; width: 40px; height: 40px; }
      .value { font-size: 1.3rem; margin: 0; }
      .hint { margin-top: 2px; }
    }
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly hint = input('');
  readonly tone = input<'neutral' | 'success' | 'danger' | 'primary'>('neutral');
}
