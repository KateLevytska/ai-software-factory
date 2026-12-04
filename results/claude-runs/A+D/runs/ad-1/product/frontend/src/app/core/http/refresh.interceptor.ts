import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';

/** On 401, refreshes once (shared by concurrent requests) and retries the request once (FE-HTTP-03). */
export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  return next(req).pipe(
    catchError((error: unknown) => {
      const isUnauthorized =
        error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized;
      if (!isUnauthorized || req.url.endsWith(AuthEndpoint.Refresh) || !session.canRefresh())
        return throwError(() => error);
      return session
        .refreshAccessToken()
        .pipe(
          switchMap(token => next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })))
        );
    })
  );
};
