import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession, readStoredSession } from '../support/browser-session.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests, readApiUrl } from '../support/network.ts';
import { AppRoute, buildLoginUrl } from '../support/routes.ts';

const PROFILE_PATH = '/me';
const TOKEN_REFRESH_ENDPOINT = '/auth/refresh';
const REDIRECT_WAIT_MS = 30_000;

/** Makes the API answer every GET /me with 401 as the real answer otherwise is (the refresh and the other requests are the real ones). */
async function answerProfileWithUnauthorized(page: Page): Promise<void> {
  await page.route(
    url => url.pathname === PROFILE_PATH && url.port === new URL(readApiUrl()).port,
    async route => {
      const real = await route.fetch();
      await route.fulfill({ response: real, status: HttpStatus.Unauthorized });
    }
  );
}

test('F-02 AC-3: a request answered 401 after a refresh removes the session', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  await answerProfileWithUnauthorized(page);
  await createBrowserUserSession({ page, api, made }, AccountRole.Customer);
  await page.goto(AppRoute.Profile);
  await expect.poll(() => readStoredSession(page), { timeout: REDIRECT_WAIT_MS }).toBeNull();
  expect(requests).toContainEqual({ method: 'POST', path: TOKEN_REFRESH_ENDPOINT });
});

test('F-02 AC-3: a request answered 401 after a refresh opens /login with the return path', async ({
  page,
  api,
  made,
}) => {
  await answerProfileWithUnauthorized(page);
  await createBrowserUserSession({ page, api, made }, AccountRole.Customer);
  await page.goto(AppRoute.Profile);
  await expect(page).toHaveURL(buildLoginUrl(AppRoute.Profile), { timeout: REDIRECT_WAIT_MS });
});
