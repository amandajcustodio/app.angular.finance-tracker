import { Component, inject } from '@angular/core';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { ThemeService } from '../../../core/services/theme.service';

/** Botão de sol/lua que alterna entre o tema claro e o escuro. */
@Component({
  selector: 'app-theme-toggle',
  imports: [LucideMoon, LucideSun, MatTooltipModule],
  template: `
    <button
      type="button"
      class="theme-btn"
      (click)="theme.toggle()"
      [attr.aria-label]="label()"
      [matTooltip]="label()"
    >
      @if (theme.isDark()) {
        <svg lucideSun [size]="18"></svg>
      } @else {
        <svg lucideMoon [size]="18"></svg>
      }
    </button>
  `,
  styles: `
    .theme-btn {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 0;
      border-radius: var(--radius-sm);
      background: none;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .theme-btn:hover { background: var(--surface-muted); color: var(--text-primary); }
    .theme-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
  `,
})
export class ThemeToggleComponent {
  readonly theme = inject(ThemeService);
  readonly label = () => (this.theme.isDark() ? 'Usar tema claro' : 'Usar tema escuro');
}
