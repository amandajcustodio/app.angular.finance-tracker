import { Component, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AppStore } from '../../../core/repositories/app-store';

/** Escolha da pessoa titular. Só aparece quando há pessoas cadastradas. */
@Component({
  selector: 'app-holder-select',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    @if (store.holders().length) {
      <mat-form-field>
        <mat-label>{{ label() }}</mat-label>
        <mat-select [formControl]="control()">
          <mat-option [value]="null">Conjunta</mat-option>
          @for (holder of store.holders(); track holder.id) {
            <mat-option [value]="holder.id">{{ holder.name }}</mat-option>
          }
        </mat-select>
        @if (hint()) {
          <mat-hint>{{ hint() }}</mat-hint>
        }
      </mat-form-field>
    }
  `,
  styles: `
    :host { display: contents; }
  `,
})
export class HolderSelectComponent {
  readonly store = inject(AppStore);
  readonly control = input.required<FormControl<string | null>>();
  readonly label = input('Pessoa');
  readonly hint = input<string | null>(null);
}
