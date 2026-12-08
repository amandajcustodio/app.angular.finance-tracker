import { Component, input, signal } from '@angular/core';
import { LucideEye, LucideEyeOff } from '@lucide/angular';

/**
 * Botão de olho para mostrar/ocultar a senha. Use como sufixo do campo:
 *   <input #pw matInput type="password" ... />
 *   <app-password-toggle matSuffix [for]="pw" />
 */
@Component({
  selector: 'app-password-toggle',
  imports: [LucideEye, LucideEyeOff],
  template: `
    <button
      type="button"
      class="toggle-btn"
      (click)="toggle()"
      [attr.aria-label]="visible() ? 'Ocultar senha' : 'Mostrar senha'"
      [attr.aria-pressed]="visible()"
      [title]="visible() ? 'Ocultar senha' : 'Mostrar senha'"
    >
      @if (visible()) {
        <svg lucideEyeOff [size]="20"></svg>
      } @else {
        <svg lucideEye [size]="20"></svg>
      }
    </button>
  `,
  styles: `
    .toggle-btn {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      margin-right: var(--space-1);
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--text-secondary);
      cursor: pointer;
    }
    .toggle-btn:hover { background: var(--surface-muted); color: var(--text-primary); }
    .toggle-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
  `,
})
export class PasswordToggleComponent {
  readonly for = input.required<HTMLInputElement>();
  readonly visible = signal(false);

  toggle(): void {
    this.visible.update((v) => !v);
    this.for().type = this.visible() ? 'text' : 'password';
  }
}
