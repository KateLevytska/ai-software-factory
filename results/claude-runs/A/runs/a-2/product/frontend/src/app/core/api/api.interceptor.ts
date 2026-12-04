import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionStore } from '../auth/session.store';

/** Sends `/api/...` requests to the API with the session's bearer token. */
export const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  const session = inject(SessionStore);
  const router = inject(Router);
  const token = session.token();
  const outgoing = request.clone({
    url: `${environment.apiUrl}${request.url}`,
    setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return next(outgoing).pipe(
    catchError((error: unknown) => {
      // The session ended elsewhere (expired, signed out, blocked): sign in again.
      if (error instanceof HttpErrorResponse && error.status === 401 && token && !request.url.startsWith('/api/auth/')) {
        session.forget();
        void router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
      }
      return throwError(() => error);
    }),
  );
};

/** The address of a file the API serves (photos), e.g. `/api/files/...`. */
export function apiFile(path: string | null | undefined): string | null {
  return path ? `${environment.apiUrl}${path}` : null;
}
