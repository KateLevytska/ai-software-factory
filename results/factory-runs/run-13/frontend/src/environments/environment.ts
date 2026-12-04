import type { HttpInterceptorFn } from '@angular/common/http';

/** Build-time settings for local development (FE-DATA-01). */
export const environment = {
  production: false,
  /** Interceptors only this configuration adds: none; the `mock` configuration adds the mocks' (FE-DATA-07). */
  extraInterceptors: [] as readonly HttpInterceptorFn[],
  apiBaseUrl: 'http://localhost:3000',
  /** Google's map of a place: the hotel page embeds it (DEF-FORM-02). */
  mapsUrl: 'https://www.google.com/maps',
};
