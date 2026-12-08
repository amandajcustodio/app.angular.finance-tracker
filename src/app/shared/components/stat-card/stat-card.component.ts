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
    .stat { padding: 1.15rem 1.2rem; min-height: 132px; }
    .icon-wrap {
      width: 36px; height: 36px; border-radius: 10px;
      display: grid; place-items: center;
      background: var(--surface-muted);
      margin-bottom: 0.85rem;
      color: var(--text-secondary);
    }
    .tone-success .icon-wrap { background: var(--success-soft); color: var(--success); }
    .tone-danger .icon-wrap { background: var(--danger-soft); color: var(--danger); }
    .tone-primary .icon-wrap { background: var(--primary-soft); color: var(--primary); }
    .label { margin: 0; color: var(--text-secondary); font-size: 0.85rem; }
    .value { margin: 0.2rem 0 0; font-size: 1.45rem; font-weight: 650; letter-spacing: -0.03em; }
    .hint { margin: 0.35rem 0 0; font-size: 0.8rem; color: var(--text-secondary); }
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly hint = input('');
  readonly tone = input<'neutral' | 'success' | 'danger' | 'primary'>('neutral');
}
