import { AUTH_CONFIG } from '../auth.config';

/** Forgets the session an earlier test kept in the browser, so each test starts signed out. */
export function clearStoredSession(): void {
  localStorage.removeItem(AUTH_CONFIG.storageKey);
}
