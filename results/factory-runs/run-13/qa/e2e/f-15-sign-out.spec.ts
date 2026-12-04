import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, sendRefresh } from '../support/accounts.ts';
import { readStoredSession } from '../support/browser-session.ts';
import { Viewer, VIEWER_NAV } from '../support/header-texts.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { sendProfileRead } from '../support/profile.ts';
import { ShellRoute } from '../support/routes.ts';
import { HeaderPage } from './header.page.ts';

const SIGN_OUT_PATH = '/auth/sign-out';
for (const role of Object.values(AccountRole)) {
  test(`F-15 AC-3: after «Вийти» a ${role} is on / with the visitor's menu`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.signInAs({ api, made }, { role });
    await header.signOut();
    await expect(page).toHaveURL(ShellRoute.Home);
    await expect(header.signInLink).toBeVisible();
    await expect(header.userButton).toHaveCount(0);
    await expect(header.navLinks).toHaveText(VIEWER_NAV[Viewer.Visitor].map(item => item.name));
  });
}

test('F-15 AC-3: «Вийти» sends the sign-out to the API and drops the stored session', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const header = new HeaderPage(page);
  await header.signInAs({ api, made }, { role: AccountRole.Customer });
  await expect.poll(() => readStoredSession(page)).not.toBeNull();
  await header.signOut();
  await expect(header.signInLink).toBeVisible();
  expect(requests).toContainEqual({ method: 'POST', path: SIGN_OUT_PATH });
  await expect.poll(() => readStoredSession(page)).toBeNull();
});

test('F-15 AC-3: a request with the former access token is answered 401', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  await header.signInAs({ api, made }, { role: AccountRole.Customer });
  const session = await readStoredSession(page);
  expect((await sendProfileRead(api, session?.accessToken)).status()).toBe(HttpStatus.Ok);
  await header.signOut();
  await expect(header.signInLink).toBeVisible();
  expect((await sendProfileRead(api, session?.accessToken)).status()).toBe(HttpStatus.Unauthorized);
});

test('F-15 AC-3: the former refresh token no longer gives a new session', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  await header.signInAs({ api, made }, { role: AccountRole.Customer });
  const session = await readStoredSession(page);
  await header.signOut();
  await expect(header.signInLink).toBeVisible();
  expect((await sendRefresh(api, session?.refreshToken ?? '')).status()).toBe(
    HttpStatus.Unauthorized
  );
});
