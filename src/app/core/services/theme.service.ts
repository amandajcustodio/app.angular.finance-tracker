import { DOCUMENT } from '@angular/common';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { STORAGE_KEYS } from '../constants/app.constants';

export type ThemePreference = 'light' | 'dark' | 'system';

const META_COLORS = { light: '#2f7d5c', dark: '#1b1f1d' } as const;

/**
 * Tema claro/escuro. A preferência fica no localStorage (só preferência de interface).
 * "system" segue o tema do aparelho e muda junto com ele.
 * O primeiro tema é aplicado por public/theme-init.js, antes do Angular carregar.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia('(prefers-color-scheme: dark)');
  private readonly systemDark = signal(this.media?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.readPreference());
  readonly isDark = computed(() =>
    this.preference() === 'system' ? this.systemDark() : this.preference() === 'dark',
  );

  constructor() {
    this.media?.addEventListener('change', (e) => this.systemDark.set(e.matches));
    effect(() => {
      const dark = this.isDark();
      this.document.documentElement.classList.toggle('dark', dark);
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? META_COLORS.dark : META_COLORS.light);
    });
  }

  set(preference: ThemePreference): void {
    this.preference.set(preference);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, preference);
    } catch {
      // armazenamento indisponível: vale só nesta sessão
    }
  }

  /** Alterna entre claro e escuro (sai do modo "sistema"). */
  toggle(): void {
    this.set(this.isDark() ? 'light' : 'dark');
  }

  private readPreference(): ThemePreference {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'light' || saved === 'dark' ? saved : 'system';
    } catch {
      return 'system';
    }
  }
}
