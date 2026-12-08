import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const BANK_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/banks.page').then((m) => m.BanksPage) },
  {
    path: 'new',
    loadComponent: () => import('./pages/bank-form.page').then((m) => m.BankFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  { path: ':id', loadComponent: () => import('./pages/bank-detail.page').then((m) => m.BankDetailPage) },
];
