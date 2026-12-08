import { Component, input } from '@angular/core';

@Component({
  selector: 'app-installment-badge',
  template: `<span>{{ current() }}/{{ total() }}</span>`,
  styles: `
    span {
      font-variant-numeric: tabular-nums;
      color: var(--text-secondary);
      font-size: 0.85rem;
    }
  `,
})
export class InstallmentBadgeComponent {
  readonly current = input.required<number>();
  readonly total = input.required<number>();
}
