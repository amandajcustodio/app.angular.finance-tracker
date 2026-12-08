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
      text-align: center;
      padding: 3.5rem 1.5rem;
      background: var(--surface);
      border-radius: var(--radius);
      border: 1px dashed var(--border);
    }
    h3 { margin: 0; font-size: 1.1rem; }
    p { margin: 0.5rem 0 1.1rem; color: var(--text-secondary); }
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
}
