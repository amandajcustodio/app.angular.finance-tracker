import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const EXPENSE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/expenses.page').then((m) => m.ExpensesPage) },
  {
    path: 'new',
    loadComponent: () => import('./pages/expense-form.page').then((m) => m.ExpenseFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./pages/expense-form.page').then((m) => m.ExpenseFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  { path: ':id', loadComponent: () => import('./pages/expense-detail.page').then((m) => m.ExpenseDetailPage) },
];
