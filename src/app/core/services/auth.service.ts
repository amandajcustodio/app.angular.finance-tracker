import { computed, inject, Injectable, Injector, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, map, Observable, of, switchMap, tap } from 'rxjs';
import { STORAGE_KEYS } from '../constants/app.constants';
import { ApiService } from '../http/api.service';
import { SessionEvents } from '../http/session-events';
import { AppState } from '../models/app-state.model';
import { User } from '../models/user.model';
import { AppStore } from '../repositories/app-store';

/**
 * A sessão vive em cookies httpOnly definidos pela API — o JavaScript da página
 * nunca vê o token (protege contra roubo via XSS). Aqui guardamos só o perfil.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly store = inject(AppStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private readonly user = signal<User | null>(null);

  readonly currentUser = this.user.asReadonly();
  readonly isAuthenticated = computed(() => !!this.user());

  constructor() {
    inject(SessionEvents).expired$.subscribe(() => {
      if (this.user()) {
        this.clearLocal();
        void this.router.navigate(['/login'], { queryParams: { expired: 1 } });
      }
    });
  }

  /** Executado na inicialização do app: retoma a sessão se os cookies ainda forem válidos. */
  async restore(): Promise<void> {
    this.purgeLegacyMockData();
    try {
      const user = await firstValueFrom(this.api.get<User>('/auth/me'));
      this.user.set(user);
      await firstValueFrom(this.loadData());
    } catch {
      this.clearLocal();
    }
  }

  login(email: string, password: string): Observable<User> {
    return this.api.post<User>('/auth/login', { email: email.trim(), password }).pipe(
      tap((user) => this.user.set(user)),
      switchMap((user) => this.loadData().pipe(map(() => user))),
    );
  }

  /** Cria a conta; a API já devolve a sessão aberta (cookies), então carrega os dados em seguida. */
  register(name: string, email: string, password: string): Observable<User> {
    return this.api.post<User>('/auth/register', { name: name.trim(), email: email.trim(), password }).pipe(
      tap((user) => this.user.set(user)),
      switchMap((user) => this.loadData().pipe(map(() => user))),
    );
  }

  loadData(): Observable<void> {
    return this.api.get<AppState & { user: User | null }>('/bootstrap').pipe(
      tap(({ user, ...state }) => {
        if (user) {
          this.user.set(user);
        }
        this.store.setState(state);
      }),
      map(() => undefined),
    );
  }

  setUser(user: User): void {
    this.user.set(user);
  }

  logout(): void {
    void this.unregisterPush().finally(() => {
      this.api
        .post('/auth/logout')
        .pipe(catchError(() => of(null)))
        .subscribe(() => {
          this.clearLocal();
          void this.router.navigate(['/login']);
        });
    });
  }

  /** Limpa o estado local (usado após logout, exclusão de conta ou sessão expirada). */
  clearLocal(): void {
    this.user.set(null);
    this.store.clear();
  }

  requireUserId(): string {
    const user = this.user();
    if (!user) {
      throw new Error('Usuário não autenticado.');
    }
    return user.id;
  }

  private async unregisterPush(): Promise<void> {
    try {
      const { PushService } = await import('./push.service');
      await this.injector.get(PushService).unregister();
    } catch {
      // sem push registrado — segue o logout
    }
  }

  /** Versões antigas guardavam dados mockados no localStorage; remove-os. */
  private purgeLegacyMockData(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.legacyStore);
      localStorage.removeItem(STORAGE_KEYS.legacyUser);
      localStorage.removeItem(STORAGE_KEYS.legacyVersion);
    } catch {
      // armazenamento indisponível
    }
  }
}
