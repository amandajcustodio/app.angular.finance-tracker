import { Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  template: `
    <div class="empty">
      <h3>{{ title() }}</h3>
      <p>{{ message() }}</p>
      <div class="slot">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding: var(--space-10) var(--space-6);
      background: var(--surface);
      border-radius: var(--radius);
      border: 1px dashed var(--border-strong);
    }
    :host-context(.card) .empty {
      border: 0;
      padding: var(--space-6) var(--space-4);
      background: none;
    }
    h3 { margin: 0; font-size: 1rem; font-weight: 600; }
    p { margin: var(--space-2) 0 0; max-width: 42ch; color: var(--text-secondary); font-size: 0.9rem; }
    .slot:not(:empty) { margin-top: var(--space-5); }
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
}
