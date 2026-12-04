import { test as base } from '@playwright/test';
import { resetSignInLockouts } from '../accounts.ts';

/**
 * Sign-in locks belong to the IP address, which every test of the suite shares: a test that fails
 * sign-ins starts with no failures and leaves none, whatever happens (QA-DATA-02).
 */
export const test = base.extend<{ lockoutGuard: undefined }>({
  lockoutGuard: [
    async ({ request }, use) => {
      await resetSignInLockouts(request);
      try {
        await use(undefined);
      } finally {
        await resetSignInLockouts(request);
      }
    },
    { auto: true },
  ],
});
