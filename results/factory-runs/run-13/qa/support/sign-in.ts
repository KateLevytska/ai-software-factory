import type { Page } from '@playwright/test';
import { HttpStatus } from './http.ts';
import { readBaseOrigin } from './network.ts';

const SIGN_IN_PATH = '**/auth/sign-in';
const RETRY_SECONDS_PER_MINUTE = 60;

/** Makes every sign-in request of the page fail on the network, as a dropped connection does: the API never answers. */
export async function abortSignInRequests(page: Page): Promise<void> {
  await page.route(SIGN_IN_PATH, route => route.abort('connectionfailed'));
}

/**
 * Answers every sign-in request of the page with the lock (429, `Retry-After`) the API gives after too
 * many failures, without failing any real sign-in: a real lock is the whole suite's (every test
 * shares the address), so only the test of the lock itself takes one.
 */
export async function lockSignInRequests(page: Page, minutes: number): Promise<void> {
  const origin = readBaseOrigin();
  await page.route(SIGN_IN_PATH, route =>
    route.fulfill({
      status: HttpStatus.TooManyRequests,
      contentType: 'application/problem+json',
      headers: {
        'retry-after': String(minutes * RETRY_SECONDS_PER_MINUTE),
        'access-control-allow-origin': origin,
        'access-control-expose-headers': 'retry-after',
      },
      body: JSON.stringify({
        type: 'about:blank',
        title: 'TooManyRequests',
        status: HttpStatus.TooManyRequests,
        detail: 'Sign-in from this address is locked.',
      }),
    })
  );
}
