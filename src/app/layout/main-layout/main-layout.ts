import { Component, inject } from '@angular/core';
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
} from '@lucide/angular';
import { AuthService } from '../../core/services/auth.service';
import { LayoutService } from '../../core/services/layout.service';
import { ThemeToggleComponent } from '../../shared/components/theme-toggle/theme-toggle.component';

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
    LucideMenu,
    LucidePanelLeft,
    LucideLogOut,
    LucideUser,
    LucideX,
    LucideRefreshCw,
    ThemeToggleComponent,
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayoutComponent {
  readonly layout = inject(LayoutService);
  readonly auth = inject(AuthService);
}
