import { InjectionToken } from '@angular/core';

/** Where the session is kept between visits (DEF-SEC-03): the browser's localStorage; tests give their own. */
export const SESSION_STORAGE = new InjectionToken<Storage>('SESSION_STORAGE', {
  providedIn: 'root',
  factory: () => localStorage,
});
