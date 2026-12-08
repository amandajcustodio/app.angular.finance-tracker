import { HttpClient, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, shareReplay, switchMap, throwError } from 'rxjs';
import { API_BASE } from '../constants/app.constants';
import { SessionEvents } from './session-events';

let refreshInFlight: Observable<unknown> | null = null;

/**
 * - Marca toda chamada à API com X-Requested-With (exigido pela proteção CSRF do servidor).
 * - Se o access token (15 min) expirar, renova a sessão UMA vez e repete a requisição.
 * - Se não der para renovar, avisa o app para voltar ao login.
 */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE)) {
    return next(req);
  }
  const http = inject(HttpClient);
  const events = inject(SessionEvents);
  const withHeaders = (r: HttpRequest<unknown>) =>
    r.clone({ setHeaders: { 'X-Requested-With': 'FinanceFlow' }, withCredentials: true });

  const isAuthCall = /\/auth\/(login|register|refresh|logout)$/.test(req.url);

  return next(withHeaders(req)).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || isAuthCall) {
        return throwError(() => err);
      }
      refreshInFlight ??= http.post(`${API_BASE}/auth/refresh`, {}).pipe(
        finalize(() => (refreshInFlight = null)),
        shareReplay(1),
      );
      return refreshInFlight.pipe(
        catchError((refreshErr: unknown) => {
          events.expired();
          return throwError(() => refreshErr);
        }),
        switchMap(() => next(withHeaders(req))),
      );
    }),
  );
};
