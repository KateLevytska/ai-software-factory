import type { HttpInterceptorFn } from '@angular/common/http';

/** Build-time settings for production builds (FE-DATA-01). */
export const environment = {
  production: true,
  extraInterceptors: [] as readonly HttpInterceptorFn[],
  apiBaseUrl: '/api',
  /** Google's map of a place: the hotel page embeds it (DEF-FORM-02). */
  mapsUrl: 'https://www.google.com/maps',
};
