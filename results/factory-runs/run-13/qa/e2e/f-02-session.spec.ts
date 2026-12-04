import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, endSession } from '../support/accounts.ts';
import { readStoredSession, createBrowserUserSession } from '../support/browser-session.ts';
import { buildInstantIn, readSecondsUntil } from '../support/dates.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AppRoute, buildLoginUrl } from '../support/routes.ts';

const REFRESH_MARGIN_SECONDS = PRODUCT_CONFIG.security.tokenRefreshBeforeExpirySeconds;
/** How long after the page opens a session set to expire is refreshed: the margin plus this. */
const REFRESH_DUE_IN_SECONDS = 8;
const REFRESH_WAIT_MS = 30_000;
/** A refresh is sent when the timer fires; what was read a moment after may be this much later. */
const OBSERVATION_SLACK_SECONDS = 3;
const REFRESH_PATH = '/auth/refresh';

/** An expiry that makes the refresh due `REFRESH_DUE_IN_SECONDS` from now. */
const buildRefreshDueInstant = (): string =>
  buildInstantIn(REFRESH_MARGIN_SECONDS + REFRESH_DUE_IN_SECONDS);

const isRefresh = (request: { method: string; path: string }): boolean =>
  request.method === 'POST' && request.path === REFRESH_PATH;

test('F-02 AC-3: a session kept in localStorage keeps the user in their area after a reload', async ({
  page,
  api,
  made,
}) => {
  const session = await createBrowserUserSession({ page, api, made }, AccountRole.Customer);
  await page.goto(AppRoute.Login);
  await expect(page).toHaveURL(AppRoute.Profile);
  await page.reload();
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Profile);
  expect((await readStoredSession(page))?.accessToken).toBe(session.accessToken);
});

test('F-02 AC-3: a session far from its expiry is not refreshed', async ({ page, api, made }) => {
  const requests = recordApiRequests(page);
  const session = await createBrowserUserSession({ page, api, made }, AccountRole.Customer);
  expect(readSecondsUntil(session.expiresAt)).toBeGreaterThan(REFRESH_MARGIN_SECONDS);
  await page.goto(AppRoute.Profile);
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Profile);
  expect(requests.filter(isRefresh)).toHaveLength(0);
});

test('F-02 AC-3: the session is refreshed tokenRefreshBeforeExpirySeconds before the access token expires', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const session = await createBrowserUserSession(
    { page, api, made },
    AccountRole.Customer,
    buildRefreshDueInstant()
  );
  await page.goto(AppRoute.Profile);
  await expect.poll(() => requests.filter(isRefresh).length, { timeout: REFRESH_WAIT_MS }).toBe(1);
  const secondsLeft = readSecondsUntil(session.expiresAt);
  expect(secondsLeft).toBeLessThanOrEqual(REFRESH_MARGIN_SECONDS);
  expect(secondsLeft).toBeGreaterThanOrEqual(REFRESH_MARGIN_SECONDS - OBSERVATION_SLACK_SECONDS);
});

test('F-02 AC-3: a refresh replaces the stored session and keeps the user on the page', async ({
  page,
  api,
  made,
}) => {
  const session = await createBrowserUserSession(
    { page, api, made },
    AccountRole.Customer,
    buildRefreshDueInstant()
  );
  await page.goto(AppRoute.Profile);
  await expect
    .poll(async () => (await readStoredSession(page))?.accessToken ?? null, {
      timeout: REFRESH_WAIT_MS,
    })
    .not.toBeNull();
  await expect
    .poll(async () => (await readStoredSession(page))?.accessToken, { timeout: REFRESH_WAIT_MS })
    .not.toBe(session.accessToken);
  const refreshed = await readStoredSession(page);
  expect(refreshed?.refreshToken).toBeTruthy();
  expect(refreshed?.refreshToken).not.toBe(session.refreshToken);
  expect(Date.parse(refreshed?.expiresAt ?? '')).toBeGreaterThan(Date.parse(session.expiresAt));
  expect(refreshed?.user).toEqual(session.user);
  await expect(page).toHaveURL(AppRoute.Profile);
});

/** Opens /profile with a session whose refresh token the API refuses and whose refresh is due soon. */
async function openWithRefusedRefresh(visit: Parameters<typeof createBrowserUserSession>[0]) {
  const session = await createBrowserUserSession(
    visit,
    AccountRole.Customer,
    buildRefreshDueInstant()
  );
  await endSession(visit.api, session.accessToken);
  await visit.page.goto(AppRoute.Profile);
  await expect(visit.page.getByRole('banner')).toBeVisible();
}

test('F-02 AC-3: a failed refresh removes the session', async ({ page, api, made }) => {
  await openWithRefusedRefresh({ page, api, made });
  await expect.poll(() => readStoredSession(page), { timeout: REFRESH_WAIT_MS }).toBeNull();
});

test('F-02 AC-3: a failed refresh opens /login with the return path', async ({
  page,
  api,
  made,
}) => {
  await openWithRefusedRefresh({ page, api, made });
  await expect(page).toHaveURL(buildLoginUrl(AppRoute.Profile), { timeout: REFRESH_WAIT_MS });
});
