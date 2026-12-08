import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { API_BASE } from '../constants/app.constants';

/** Erro da API com a mensagem já pronta para exibir ao usuário. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return new ApiError('Sem conexão com o servidor. Verifique sua internet.', 0, 'OFFLINE');
    }
    const body = err.error as { message?: string; code?: string } | null;
    return new ApiError(body?.message ?? 'Não foi possível concluir a operação.', err.status, body?.code);
  }
  return new ApiError((err as Error)?.message ?? 'Erro inesperado.', 500);
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  get<T>(path: string): Observable<T> {
    return this.http.get<T>(`${API_BASE}${path}`).pipe(catchError((e) => throwError(() => toApiError(e))));
  }

  post<T>(path: string, body: unknown = {}): Observable<T> {
    return this.http.post<T>(`${API_BASE}${path}`, body).pipe(catchError((e) => throwError(() => toApiError(e))));
  }

  put<T>(path: string, body: unknown): Observable<T> {
    return this.http.put<T>(`${API_BASE}${path}`, body).pipe(catchError((e) => throwError(() => toApiError(e))));
  }

  patch<T>(path: string, body: unknown): Observable<T> {
    return this.http.patch<T>(`${API_BASE}${path}`, body).pipe(catchError((e) => throwError(() => toApiError(e))));
  }

  delete<T>(path: string, body?: unknown): Observable<T> {
    return this.http
      .delete<T>(`${API_BASE}${path}`, { body })
      .pipe(catchError((e) => throwError(() => toApiError(e))));
  }
}
