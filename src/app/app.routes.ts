import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout/main-layout').then((m) => m.MainLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'expenses',
        loadChildren: () => import('./features/expenses/expenses.routes').then((m) => m.EXPENSE_ROUTES),
      },
      {
        path: 'incomes',
        loadChildren: () => import('./features/incomes/incomes.routes').then((m) => m.INCOME_ROUTES),
      },
      {
        path: 'investments',
        loadChildren: () =>
          import('./features/investments/investments.routes').then((m) => m.INVESTMENT_ROUTES),
      },
      {
        path: 'planning',
        loadChildren: () => import('./features/planning/planning.routes').then((m) => m.PLANNING_ROUTES),
      },
      {
        path: 'people',
        loadComponent: () => import('./features/holders/holders.page').then((m) => m.HoldersPage),
      },
      {
        path: 'banks',
        loadChildren: () => import('./features/banks/banks.routes').then((m) => m.BANK_ROUTES),
      },
      {
        path: 'credit-cards',
        loadChildren: () =>
          import('./features/credit-cards/credit-cards.routes').then((m) => m.CREDIT_CARD_ROUTES),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./features/categories/pages/categories.page').then((m) => m.CategoriesPage),
      },
      {
        path: 'transactions',
        loadComponent: () =>
          import('./features/transactions/pages/transactions.page').then((m) => m.TransactionsPage),
      },
      {
        path: 'integrations',
        loadComponent: () =>
          import('./features/integrations/integrations.page').then((m) => m.IntegrationsPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/pages/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
