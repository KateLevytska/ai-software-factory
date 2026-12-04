import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { SessionService } from '@core/auth/session-service/session-service';
import { isApiUrl } from './is-api-url.util';

/** Adds the access token to requests for our API only (FE-HTTP-02). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(SessionService).accessToken();
  if (!token || !isApiUrl(req.url)) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
