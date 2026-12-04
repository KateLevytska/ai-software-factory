import type { HttpInterceptorFn } from '@angular/common/http';
import { mockInterceptor } from '../app/core/http/mock.interceptor';

/**
 * Build-time settings of the `mock` configuration: the API is answered by the mocks of the contract
 * (FE-DATA-07). Only this file reaches the mock interceptor, so no other build contains it.
 */
export const environment = {
  production: false,
  extraInterceptors: [mockInterceptor] as readonly HttpInterceptorFn[],
  apiBaseUrl: 'http://localhost:3000',
  /** Google's map of a place: the hotel page embeds it (DEF-FORM-02). */
  mapsUrl: 'https://www.google.com/maps',
};
