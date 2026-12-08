import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Category, CategoryType } from '../../../core/models/category.model';
import { CategoryService } from '../../../core/services/category.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { CATEGORY_TYPE_LABELS } from '../../../core/utils/labels';

@Component({
  selector: 'app-categories-page',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    PageHeaderComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
  ],
  templateUrl: './categories.page.html',
  styles: `
    .category-form {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto;
      gap: var(--space-3);
      align-items: center;
    }
    .category-actions { display: flex; gap: var(--space-2); }
    .split.even { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .list-item.editing { background: var(--primary-soft); margin: 0 calc(-1 * var(--space-3)); padding-inline: var(--space-3); border-radius: var(--radius-sm); }
    @media (max-width: 900px) {
      .split.even { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 720px) {
      .category-form { grid-template-columns: minmax(0, 1fr); }
      .category-actions > * { flex: 1; }
    }
  `,
})
export class CategoriesPage {
  private readonly service = inject(CategoryService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  readonly showInactive = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly typeLabels = CATEGORY_TYPE_LABELS;
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    type: this.fb.nonNullable.control<CategoryType>('expense', Validators.required),
  });

  readonly expenseCats = computed(() =>
    this.service.categories().filter((item) => item.type === 'expense' && (this.showInactive() || item.active)),
  );
  readonly incomeCats = computed(() =>
    this.service.categories().filter((item) => item.type === 'income' && (this.showInactive() || item.active)),
  );

  cancelEdit(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', type: 'expense' });
  }

  edit(category: Category): void {
    this.editingId.set(category.id);
    this.form.patchValue({ name: category.name, type: category.type });
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.saving.set(true);
    const payload = this.form.getRawValue();
    const id = this.editingId();
    const request = id
      ? this.service.updateCategory(id, payload)
      : this.service.createCategory(payload);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.editingId.set(null);
        this.form.reset({ name: '', type: 'expense' });
        this.toast.success(id ? 'Categoria atualizada.' : 'Categoria criada.');
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }

  async toggle(category: Category): Promise<void> {
    if (category.active) {
      const ok = await this.confirm.confirm({
        title: 'Desativar categoria?',
        message: `${category.name} será ocultada das listagens padrão.`,
        confirmLabel: 'Desativar',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    this.service.updateCategory(category.id, { active: !category.active }).subscribe({
      next: () => this.toast.success('Categoria atualizada.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
