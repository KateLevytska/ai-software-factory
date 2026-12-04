import { describe, it, expect } from 'vitest';
import { AUTH_CONFIG } from '../auth.config';
import { clearStoredSession } from './clear-stored-session';

describe('clearStoredSession', () => {
  it('F-02 AC-3: forgets the kept session', () => {
    localStorage.setItem(AUTH_CONFIG.storageKey, '{}');
    clearStoredSession();
    expect(localStorage.getItem(AUTH_CONFIG.storageKey)).toBeNull();
  });
});
