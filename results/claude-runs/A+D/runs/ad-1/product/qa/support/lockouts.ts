// The sign-in lockout counts failures by address (DEF-SEC-01): a test that fails a sign-in on
// purpose clears it after itself, so the suite's other sign-ins from this runner go on.
import type { APIRequestContext } from '@playwright/test';

/** Clears every sign-in lockout through test support. */
export async function clearSignInLockouts(api: APIRequestContext): Promise<void> {
  const response = await api.delete('test/sign-in-lockouts');
  if (!response.ok()) throw new Error(`clearing lockouts failed: ${response.status()}`);
}
