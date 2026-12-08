import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-search-input',
  imports: [FormsModule],
  template: `
    <label class="search">
      <span class="sr-only">{{ label() }}</span>
      <input
        type="search"
        [placeholder]="placeholder()"
        [(ngModel)]="value"
        [attr.aria-label]="label()"
      />
    </label>
  `,
  styles: `
    .search { display: block; }
    input {
      width: 100%;
      min-width: 220px;
      height: 42px;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 0 0.9rem;
      background: var(--surface);
    }
  `,
})
export class SearchInputComponent {
  readonly label = input('Buscar');
  readonly placeholder = input('Buscar');
  readonly value = model('');
}
