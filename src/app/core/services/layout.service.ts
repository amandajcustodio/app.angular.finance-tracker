import { Injectable, signal } from '@angular/core';

export interface PageAction {
  label: string;
  click: () => void;
}

@Injectable({ providedIn: 'root' })
export class LayoutService {
  readonly sidebarCollapsed = signal(false);
  readonly mobileOpen = signal(false);
  readonly title = signal('Dashboard');
  readonly subtitle = signal('');
  readonly breadcrumbs = signal<{ label: string; path?: string }[]>([]);

  toggleSidebar(): void {
    this.sidebarCollapsed.update((value) => !value);
  }

  toggleMobile(): void {
    this.mobileOpen.update((value) => !value);
  }

  closeMobile(): void {
    this.mobileOpen.set(false);
  }
}
