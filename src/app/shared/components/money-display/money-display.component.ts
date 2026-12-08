import { Component, input } from '@angular/core';
import { BrlPipe } from '../../../core/utils/pipes';

@Component({
  selector: 'app-money-display',
  imports: [BrlPipe],
  template: `<span [class.income]="tone() === 'income'" [class.expense]="tone() === 'expense'">{{
    signed() ? prefix() : ''
  }}{{ value() | brl }}</span>`,
  styles: `
    span { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .income { color: var(--success); font-weight: 600; }
    .expense { color: var(--danger); font-weight: 600; }
  `,
})
export class MoneyDisplayComponent {
  readonly value = input.required<number>();
  readonly tone = input<'income' | 'expense' | 'neutral'>('neutral');
  readonly signed = input(false);

  prefix(): string {
    return this.tone() === 'income' ? '+ ' : this.tone() === 'expense' ? '- ' : '';
  }
}
