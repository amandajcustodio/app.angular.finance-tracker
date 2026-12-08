import { computed, inject, Injectable } from '@angular/core';
import { Observable, of, tap, throwError } from 'rxjs';
import { ApiService } from '../http/api.service';
import { Category, CategoryType } from '../models/category.model';
import { AppStore } from '../repositories/app-store';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly store = inject(AppStore);
  private readonly api = inject(ApiService);

  readonly categories = computed(() => this.store.categories());

  getCategories(includeInactive = false): Observable<Category[]> {
    return of(this.store.categories().filter((item) => includeInactive || item.active));
  }

  createCategory(payload: { name: string; type: CategoryType }): Observable<Category> {
    const name = payload.name.trim();
    if (this.exists(name, payload.type)) {
      return throwError(() => new Error('Já existe uma categoria com este nome e tipo.'));
    }
    return this.api
      .post<Category>('/categories', { name, type: payload.type })
      .pipe(tap((category) => this.store.apply({ categories: [category] })));
  }

  updateCategory(
    id: string,
    data: { name?: string; type?: CategoryType; active?: boolean },
  ): Observable<Category> {
    const current = this.store.categories().find((item) => item.id === id);
    if (current && data.name !== undefined && this.exists(data.name.trim(), data.type ?? current.type, id)) {
      return throwError(() => new Error('Já existe uma categoria com este nome e tipo.'));
    }
    return this.api
      .patch<Category>(`/categories/${id}`, { ...data, name: data.name?.trim() })
      .pipe(tap((category) => this.store.apply({ categories: [category] })));
  }

  private exists(name: string, type: CategoryType, ignoreId?: string): boolean {
    return this.store
      .categories()
      .some((item) => item.id !== ignoreId && item.type === type && item.name.toLowerCase() === name.toLowerCase());
  }
}
