import { Component, computed, DestroyRef, DOCUMENT, inject } from '@angular/core';
import { ResolveEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  LucideLayoutDashboard,
  LucideReceipt,
  LucideTrendingUp,
  LucideArrowLeftRight,
  LucideLandmark,
  LucideCreditCard,
  LucideTags,
  LucideMenu,
  LucidePanelLeft,
  LucideLogOut,
  LucideUser,
  LucideX,
  LucideRefreshCw,
  LucideChartLine,
  LucideCalendarRange,
  LucideUsers,
  LucideCheck,
  LucideChevronDown,
} from '@lucide/angular';
import { AuthService } from '../../core/services/auth.service';
import { LayoutService } from '../../core/services/layout.service';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';
import { AppStore, HolderFilter } from '../../core/repositories/app-store';

const SECTIONS = ['expenses', 'incomes', 'investments', 'transactions'] as const;

@Component({
  selector: 'app-main-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
    LucideLayoutDashboard,
    LucideReceipt,
    LucideTrendingUp,
    LucideArrowLeftRight,
    LucideLandmark,
    LucideCreditCard,
    LucideTags,
    LucideChartLine,
    LucideMenu,
    LucidePanelLeft,
    LucideLogOut,
    LucideUser,
    LucideX,
    LucideRefreshCw,
    LucideCalendarRange,
    LucideUsers,
    LucideCheck,
    LucideChevronDown,
    ThemeToggleComponent,
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayoutComponent {
  readonly layout = inject(LayoutService);
  readonly auth = inject(AuthService);
  readonly store = inject(AppStore);

  readonly filterLabel = computed(() => {
    const f = this.store.holderFilter();
    if (f === 'all') return 'Todos';
    if (f === 'joint') return 'Conjunta';
    return this.store.holderName(f);
  });

  setFilter(value: HolderFilter): void {
    this.store.setHolderFilter(value);
  }

  constructor() {
    // Cada área financeira tem sua cor: o CSS troca a cor principal por <html data-section>.
    const root = inject(DOCUMENT).documentElement;
    const router = inject(Router);
    const apply = (url: string) => {
      const section = SECTIONS.find((s) => url === `/${s}` || url.startsWith(`/${s}/`) || url.startsWith(`/${s}?`));
      if (section) root.dataset['section'] = section;
      else delete root.dataset['section'];
    };
    apply(router.url);
    const sub = router.events
      .pipe(filter((e): e is ResolveEnd => e instanceof ResolveEnd))
      .subscribe((e) => apply(e.urlAfterRedirects));
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      delete root.dataset['section'];
    });
  }
}
