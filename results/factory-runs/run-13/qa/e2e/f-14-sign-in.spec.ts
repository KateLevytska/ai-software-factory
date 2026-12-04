import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import {
  AccountRole,
  createTestUser,
  failSignIns,
  generateEmail,
  generateStrongPassword,
} from '../support/accounts.ts';
import { expectFitsWindowWidth } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AppRoute, buildLoginUrl, ShellRoute } from '../support/routes.ts';
import { abortSignInRequests, lockSignInRequests } from '../support/sign-in.ts';
import { buildAttemptsLeftText, buildLockedText, SIGN_IN_ALERT } from '../support/sign-in-texts.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { HeaderPage } from './header.page.ts';
import { SignInPage } from './sign-in.page.ts';

const test = mergeTests(browser, lockout);

// Every test here signs in with real credentials or fails a sign-in, from the address the whole suite
// shares: a failure counts against it and a lock (the 429 test) refuses every sign-in from it. So the
// tests run one after another, and only this file resets the lockout (a reset from another file would
// wipe the failures a test has just made).
test.describe.configure({ mode: 'serial' });

const LOCKOUT = PRODUCT_CONFIG.security.lockout;

const SIGN_IN_LANDING: Record<AccountRole, AppRoute> = {
  [AccountRole.Customer]: AppRoute.Profile,
  [AccountRole.Receptionist]: AppRoute.Reception,
  [AccountRole.Admin]: AppRoute.AdminHotels,
};

/**
 * A return path the role may open that is not its landing, so a sign-in page that ignores the return
 * path (and leads to the landing) fails the row. Its pathname is asserted exactly.
 */
const ALLOWED_RETURN_PATHS = [
  { role: AccountRole.Customer, returnPath: ShellRoute.Hotels },
  { role: AccountRole.Receptionist, returnPath: ShellRoute.Hotels },
  { role: AccountRole.Receptionist, returnPath: AppRoute.Profile },
  { role: AccountRole.Admin, returnPath: ShellRoute.Hotels },
  { role: AccountRole.Admin, returnPath: AppRoute.Profile },
  { role: AccountRole.Admin, returnPath: ShellRoute.AdminStaff },
] as const;

/** A page of another role's area: the return path a role may not open, so the app leads them to their own area. */
const FORBIDDEN_RETURN_PATHS = [
  { role: AccountRole.Customer, returnPath: AppRoute.Reception },
  { role: AccountRole.Customer, returnPath: AppRoute.AdminHotels },
  { role: AccountRole.Receptionist, returnPath: AppRoute.AdminHotels },
  { role: AccountRole.Admin, returnPath: AppRoute.Reception },
] as const;

for (const role of Object.values(AccountRole)) {
  test(`F-14 AC-1: a ${role} signs in on /login and lands on ${SIGN_IN_LANDING[role]}`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role });
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);

    await signIn.waitToLeave();
    await expect(page).toHaveURL(SIGN_IN_LANDING[role]);
  });

  test(`F-14 AC-1: the sign-in request of a ${role} holds only the e-mail and the password`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role });
    const signIn = new SignInPage(page);
    await signIn.open();
    const sent = page.waitForRequest(
      request => request.method() === 'POST' && new URL(request.url()).pathname === '/auth/sign-in'
    );
    await signIn.signIn(user);

    expect((await sent).postDataJSON()).toEqual({ email: user.email, password: user.password });
    await signIn.waitToLeave();
  });
}

for (const row of ALLOWED_RETURN_PATHS) {
  test(`F-14 AC-1: a ${row.role} signing in with the return path ${row.returnPath} lands on it, not on ${SIGN_IN_LANDING[row.role]}`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: row.role });
    await page.goto(buildLoginUrl(row.returnPath));
    await new SignInPage(page).signIn(user);

    await expect(page).toHaveURL(url => url.pathname === `${row.returnPath}`);
  });
}

for (const row of FORBIDDEN_RETURN_PATHS) {
  test(`F-14 AC-1: a ${row.role} signing in with the return path ${row.returnPath} of another role lands on ${SIGN_IN_LANDING[row.role]} @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: row.role });
    await page.goto(buildLoginUrl(row.returnPath));
    await new SignInPage(page).signIn(user);

    await expect(page).toHaveURL(SIGN_IN_LANDING[row.role]);
  });
}

test('F-14 AC-3: a wrong password shows one message with the attempts left', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn({ email: user.email, password: generateStrongPassword() });

  const alert = signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(buildAttemptsLeftText(LOCKOUT.failedSignIns - 1));
  await expect(page).toHaveURL(/\/login/);
});

test('F-14 AC-3: the attempts left count down with each wrong sign-in', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const signIn = new SignInPage(page);
  await signIn.open();
  await failSignIns(api, user.email, 2);
  await signIn.signIn({ email: user.email, password: generateStrongPassword() });

  await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toContainText(
    buildAttemptsLeftText(LOCKOUT.failedSignIns - 3)
  );
});

test('F-14 AC-3: an unknown e-mail gets the same message, so it does not say which part was wrong', async ({
  page,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn({ email: generateEmail(), password: generateStrongPassword() });

  const alert = signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(buildAttemptsLeftText(LOCKOUT.failedSignIns - 1));
});

test('F-14 AC-3: after a 401 the form keeps the e-mail and the password', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const wrongPassword = generateStrongPassword();
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn({ email: user.email, password: wrongPassword });

  await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toBeVisible();
  await signIn.expectValuesKept({ email: user.email, password: wrongPassword });
  await expect(signIn.submit).toBeEnabled();
});

test('F-14 AC-3: a locked sign-in shows how many minutes to wait', async ({ page, api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  await failSignIns(api, user.email, LOCKOUT.failedSignIns);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(user);

  const alert = signIn.locateAlert(SIGN_IN_ALERT.locked);
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(buildLockedText(LOCKOUT.minutes));
  await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toHaveCount(0);
});

test('F-14 AC-3: after a 429 the form keeps the values and the action is enabled', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  await lockSignInRequests(page, LOCKOUT.minutes);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(user);

  await expect(signIn.locateAlert(SIGN_IN_ALERT.locked)).toBeVisible();
  await signIn.expectValuesKept(user);
  await expect(signIn.submit).toBeEnabled();
  await expect(page).toHaveURL(/\/login/);
});

test('F-14 AC-3: a 429 with the retry time of the API shows the minutes to wait', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const minutes = LOCKOUT.minutes + 5;
  await lockSignInRequests(page, minutes);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(user);

  await expect(signIn.locateAlert(SIGN_IN_ALERT.locked)).toContainText(buildLockedText(minutes));
});
test('F-14 AC-3: a request that fails shows a message', async ({ page, api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  await abortSignInRequests(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(user);

  await expect(signIn.locateAlert(SIGN_IN_ALERT.failed)).toBeVisible();
  await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toHaveCount(0);
  await expect(page).toHaveURL(/\/login/);
});

test('F-14 AC-3: after a request that fails the form keeps the values and the action is enabled', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  await abortSignInRequests(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(user);

  await expect(signIn.locateAlert(SIGN_IN_ALERT.failed)).toBeVisible();
  await signIn.expectValuesKept(user);
  await expect(signIn.submit).toBeEnabled();
});

const SHELL_PARTS = [
  { name: 'header', locate: (shell: HeaderPage) => shell.header },
  { name: 'footer', locate: (shell: HeaderPage) => shell.footer },
];

for (const part of SHELL_PARTS) {
  test(`F-14 AC-4: /login has no ${part.name} after a failed sign-in`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn({ email: user.email, password: generateStrongPassword() });
    await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toBeVisible();

    await expect(part.locate(new HeaderPage(page))).toHaveCount(0);
  });
}

for (const width of ALL_VIEWPORTS) {
  test(`F-14 AC-5: the form with the wrong-credentials alert does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await setViewport(page, width);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn({ email: user.email, password: generateStrongPassword() });
    await expect(signIn.locateAlert(SIGN_IN_ALERT.wrongCredentials)).toBeVisible();

    await expectFitsWindowWidth(page, width);
  });
}
