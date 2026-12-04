import { expect, test } from '../support/fixtures/browser.ts';
import { readSession } from '../support/accounts.ts';
import { createBrowserSession, readStoredSession } from '../support/browser-session.ts';
import { recordApiRequests } from '../support/network.ts';
import { createSignedInCustomer } from '../support/profile.ts';
import { AppRoute } from '../support/routes.ts';
import { recordUnauthorized } from '../support/session-requests.ts';
import { MyBookingsPage } from './my-bookings.page.ts';

const TOKEN_REFRESH_PATH = '/auth/refresh';
const EXPIRED_TOKEN = 'a-token-the-api-does-not-know';
const MIN_CONCURRENT_REJECTIONS = 2;

test('F-02 AC-4: concurrent requests that the API refuses cause one refresh', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const refused = recordUnauthorized(page);
  const customer = await createSignedInCustomer(api, made);
  const session = readSession(customer.user);
  await createBrowserSession(page, { ...session, accessToken: EXPIRED_TOKEN });
  await page.goto(AppRoute.Profile);
  await expect(new MyBookingsPage(page).heading).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(refused.length).toBeGreaterThanOrEqual(MIN_CONCURRENT_REJECTIONS);
  expect(requests.filter(request => request.path === TOKEN_REFRESH_PATH)).toEqual([
    { method: 'POST', path: TOKEN_REFRESH_PATH },
  ]);
  const stored = await readStoredSession(page);
  expect(stored?.accessToken).not.toBe(EXPIRED_TOKEN);
  expect(stored?.user.id).toBe(customer.user.id);
});
