import {
  HttpErrorResponse,
  HttpHeaders,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ALL_MOCKS } from '../../../mocks/all.mocks';

const OK_FROM = 200;
const REDIRECT_FROM = 300;

/**
 * Answers the API's requests from the mocks of the contract while the backend is not ready
 * (FE-DATA-07); a request without a mock goes on. Registered only by the `mock` configuration, as the
 * innermost interceptor — the API itself — so the token, the refresh and the error mapping run as in production.
 */
export const mockInterceptor: HttpInterceptorFn = (req, next) => {
  const path = new URL(req.url, location.origin).pathname;
  const handler = ALL_MOCKS[`${req.method} ${path}`];
  if (!handler) return next(req);
  const { status, body, headers } = handler({ body: req.body });
  return status >= OK_FROM && status < REDIRECT_FROM
    ? of(new HttpResponse({ status, body, url: req.url }))
    : throwError(
        () =>
          new HttpErrorResponse({
            status,
            error: body,
            url: req.url,
            headers: new HttpHeaders(headers),
          })
      );
};
