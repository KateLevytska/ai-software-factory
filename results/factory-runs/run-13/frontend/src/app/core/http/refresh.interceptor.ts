import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpStatusCode,
} from '@angular/common/http';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { AuthEndpoint } from '@core/auth/auth-endpoint.enum';
import { SessionService } from '@core/auth/session-service/session-service';
import { isApiUrl } from './is-api-url.util';

const isUnauthorized = (error: unknown): boolean =>
  error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized;

/** The token to retry with: the current one when another request has refreshed meanwhile, else a refreshed one. */
function getFreshToken(session: SessionService, req: HttpRequest<unknown>): Observable<string> {
  const current = session.accessToken();
  const sentCurrent = req.headers.get('Authorization') === `Bearer ${current}`;
  return current && !sentCurrent ? of(current) : session.refreshAccessToken();
}

/** Sends the request once more with a fresh token; a 401 even now ends the session. */
function retryWithFreshToken(
  req: HttpRequest<unknown>,
  next: HttpHandlerFn,
  session: SessionService
): Observable<HttpEvent<unknown>> {
  const retryRequest = (token: string) =>
    next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  const endOnUnauthorized = (error: unknown) => {
    if (isUnauthorized(error)) session.removeExpiredSession();
    return throwError(() => error);
  };
  return getFreshToken(session, req).pipe(switchMap(retryRequest), catchError(endOnUnauthorized));
}

/**
 * On 401 from the API, refreshes once (shared by concurrent requests) and retries the request once
 * (FE-HTTP-03); a 401 after the refresh ends the session.
 */
export const refreshInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  return next(req).pipe(
    catchError((error: unknown) => {
      const skip =
        !isUnauthorized(error) ||
        !isApiUrl(req.url) ||
        req.url.endsWith(AuthEndpoint.Refresh) ||
        !session.canRefresh();
      return skip ? throwError(() => error) : retryWithFreshToken(req, next, session);
    })
  );
};
