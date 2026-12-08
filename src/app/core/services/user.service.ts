import { computed, inject, Injectable } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { ApiService } from '../http/api.service';
import { User } from '../models/user.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly profile = computed(() => this.auth.currentUser());

  getProfile(): Observable<User | null> {
    return of(this.auth.currentUser());
  }

  updateName(name: string): Observable<User> {
    return this.api.patch<User>('/users/me', { name: name.trim() }).pipe(tap((user) => this.auth.setUser(user)));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.api.put<void>('/users/me/password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  softDelete(): Observable<User> {
    return this.api.delete<User>('/users/me');
  }
}
