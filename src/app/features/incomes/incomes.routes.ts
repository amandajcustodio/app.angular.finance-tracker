import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const INCOME_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/incomes.page').then((m) => m.IncomesPage) },
  {
    path: 'new',
    loadComponent: () => import('./pages/income-form.page').then((m) => m.IncomeFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./pages/income-form.page').then((m) => m.IncomeFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  { path: ':id', loadComponent: () => import('./pages/income-detail.page').then((m) => m.IncomeDetailPage) },
];
