import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { API_BASE } from '../config/api.config';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${API_BASE}/`) || request.url === `${API_BASE}/auth/login` ||
      request.url === `${API_BASE}/auth/admin/refresh` || request.headers.has('Authorization')) return next(request);
  const auth = inject(AuthService);
  return auth.accessToken().pipe(switchMap(token => {
    const send = (value: string) => next(request.clone({ setHeaders: { Authorization: `Bearer ${value}` } }));
    return send(token).pipe(catchError(error => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) return throwError(() => error);
      return auth.refreshAfterUnauthorized(token).pipe(switchMap(send), catchError(retryError => {
        if (!(retryError instanceof HttpErrorResponse) || retryError.status === 401) auth.clear(true);
        return throwError(() => retryError);
      }));
    }));
  }));
};
