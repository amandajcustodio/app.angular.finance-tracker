import { Component, computed, inject, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { CategoryType } from '../../../core/models/category.model';
import { CategoryService } from '../../../core/services/category.service';

@Component({
  selector: 'app-category-select',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatSelectModule],
  template: `
    <mat-form-field appearance="outline" class="full">
      <mat-label>{{ label() }}</mat-label>
      <mat-select [formControl]="control()" required>
        @for (category of categories(); track category.id) {
          <mat-option [value]="category.id">{{ category.name }}</mat-option>
        }
      </mat-select>
    </mat-form-field>
  `,
})
export class CategorySelectComponent {
  private readonly categoryService = inject(CategoryService);
  readonly control = input.required<FormControl<string | null>>();
  readonly type = input<CategoryType>('expense');
  readonly label = input('Categoria');
  readonly categories = computed(() =>
    this.categoryService.categories().filter((item) => item.active && item.type === this.type()),
  );
}
