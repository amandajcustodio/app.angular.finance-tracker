import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/** Canal simples para o interceptor avisar o AuthService sem criar dependência circular. */
@Injectable({ providedIn: 'root' })
export class SessionEvents {
  readonly expired$ = new Subject<void>();

  expired(): void {
    this.expired$.next();
  }
}
