import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const CREDIT_CARD_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/credit-cards.page').then((m) => m.CreditCardsPage) },
  {
    path: 'new',
    loadComponent: () => import('./pages/credit-card-form.page').then((m) => m.CreditCardFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/credit-card-form.page').then((m) => m.CreditCardFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
];
