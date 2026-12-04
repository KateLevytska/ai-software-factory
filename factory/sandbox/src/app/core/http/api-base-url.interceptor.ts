import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '@env/environment';
import { STATIC_PATHS } from './http.config';

/** A path of our API: absolute on this site, not one of its static files, not another host. */
const isApiPath = (url: string): boolean =>
  url.startsWith('/') && !url.startsWith('//') && !STATIC_PATHS.some(path => url.startsWith(path));

/**
 * Puts the API's base URL in front of every API path (FE-DATA-04): services ask for
 * `/hotels/{id}` and never write `environment.apiBaseUrl` themselves (run-8: 14 services each held
 * a `baseUrl` and built ≈45 URLs by hand).
 */
export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) =>
  next(isApiPath(req.url) ? req.clone({ url: `${environment.apiBaseUrl}${req.url}` }) : req);
