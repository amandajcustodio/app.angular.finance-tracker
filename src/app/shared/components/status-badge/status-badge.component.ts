import { Component, input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="tone()">{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      height: 22px;
      padding: 0 var(--space-2);
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      line-height: 1;
      white-space: nowrap;
    }
    .pending { background: var(--pending-soft); color: var(--pending); }
    .paid, .received { background: var(--success-soft); color: var(--success); }
    .canceled { background: var(--neutral-soft); color: var(--neutral); }
    .overdue { background: var(--danger-soft); color: var(--danger); }
    .active { background: var(--success-soft); color: var(--success); }
    .inactive { background: var(--neutral-soft); color: var(--neutral); }
    .deleted { background: var(--danger-soft); color: var(--danger); }
  `,
})
export class StatusBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input('pending');
}
