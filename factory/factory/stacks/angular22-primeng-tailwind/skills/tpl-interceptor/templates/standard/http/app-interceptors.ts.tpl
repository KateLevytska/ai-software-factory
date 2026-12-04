import { HttpInterceptorFn } from '@angular/common/http';
import { apiBaseUrlInterceptor } from './api-base-url.interceptor';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';
import { refreshInterceptor } from './refresh.interceptor';

/**
 * The interceptors in the order app.config.ts registers them (FE-HTTP-01). The first one is the
 * outermost: it sees the request first and the response last. So `errorInterceptor` comes first and
 * maps whatever is left; `apiBaseUrlInterceptor` (the skeleton's) gives an API path its base URL
 * before `authInterceptor` recognises it as ours; `refreshInterceptor` comes last, closest to the
 * server, where a 401 is still an HttpErrorResponse it can recognise; its retry sets the new token itself.
 */
export const APP_INTERCEPTORS: readonly HttpInterceptorFn[] = [
  errorInterceptor,
  apiBaseUrlInterceptor,
  authInterceptor,
  refreshInterceptor,
];
