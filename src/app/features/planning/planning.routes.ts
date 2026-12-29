import { Routes } from '@angular/router';

export const PLANNING_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./planning.page').then((m) => m.PlanningPage) },
  { path: 'events/:id', loadComponent: () => import('./event-detail.page').then((m) => m.EventDetailPage) },
];
