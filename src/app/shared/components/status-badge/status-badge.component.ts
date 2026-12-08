import { Component, input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="tone()">{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .pending { background: #f4f1e8; color: #8a6d1f; }
    .paid, .received { background: var(--success-soft); color: var(--success); }
    .canceled { background: #ececec; color: #6b6b6b; }
    .overdue { background: var(--danger-soft); color: var(--danger); }
    .active { background: var(--success-soft); color: var(--success); }
    .inactive { background: #ececec; color: #6b6b6b; }
    .deleted { background: var(--danger-soft); color: var(--danger); }
  `,
})
export class StatusBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input('pending');
}
