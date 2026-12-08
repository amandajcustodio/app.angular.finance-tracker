import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';

export const INVESTMENT_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/investments.page').then((m) => m.InvestmentsPage) },
  {
    path: 'new',
    loadComponent: () => import('./pages/investment-form.page').then((m) => m.InvestmentFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: 'simulator',
    loadComponent: () => import('./pages/simulator.page').then((m) => m.SimulatorPage),
  },
  {
    path: ':id',
    loadComponent: () => import('./pages/investment-detail.page').then((m) => m.InvestmentDetailPage),
  },
  {
    path: ':id/edit',
    loadComponent: () => import('./pages/investment-form.page').then((m) => m.InvestmentFormPage),
    canDeactivate: [unsavedChangesGuard],
  },
];
