import { Component, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { LucideSearch, LucideX } from '@lucide/angular';

/** Campo de busca com a mesma altura e borda dos demais campos do app. */
@Component({
  selector: 'app-search-input',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, LucideSearch, LucideX],
  host: { class: 'search' },
  template: `
    <mat-form-field>
      <svg matIconPrefix lucideSearch [size]="18" class="icon" aria-hidden="true"></svg>
      <input
        matInput
        type="search"
        [placeholder]="placeholder()"
        [(ngModel)]="value"
        [attr.aria-label]="label()"
        autocomplete="off"
      />
      @if (value()) {
        <button matIconSuffix type="button" class="clear" aria-label="Limpar busca" (click)="value.set('')">
          <svg lucideX [size]="16"></svg>
        </button>
      }
    </mat-form-field>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .icon { display: block; margin: 0 var(--space-1) 0 var(--space-3); color: var(--text-secondary); }
    input::-webkit-search-cancel-button { display: none; }
    .clear {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      margin-right: var(--space-1);
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .clear:hover { background: var(--surface-muted); color: var(--text-primary); }
  `,
})
export class SearchInputComponent {
  readonly label = input('Buscar');
  readonly placeholder = input('Buscar');
  readonly value = model('');
}
