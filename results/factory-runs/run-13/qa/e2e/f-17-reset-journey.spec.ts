import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser } from '../support/accounts.ts';
import { recordApiRequests } from '../support/network.ts';
import { listPasswordResetEmails, RESET_CODE_KIND } from '../support/password-reset.ts';
import { RESET_TEXT } from '../support/password-reset-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AppRoute } from '../support/routes.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import { PasswordResetPage, ResetStep } from './password-reset.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-17 AC-1: the sign-in page leads to the password reset page', async ({ page }) => {
  const reset = new PasswordResetPage(page);
  await reset.openFromSignIn();

  await expect(page.getByRole('link', { name: RESET_TEXT.backLink })).toBeVisible();
  await expect(reset.request).toBeDisabled();
});

test('F-17 AC-1: asking for a code sends one to the e-mail', async ({ page, api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const requests = recordApiRequests(page);
  const reset = new PasswordResetPage(page);
  await reset.open();
  await reset.enterEmailForCode(user.email);

  const emails = await listPasswordResetEmails(api, user.email);
  expect(emails).toHaveLength(1);
  expect(emails[0]?.kind).toBe(RESET_CODE_KIND);
  expect(emails[0]?.code).toMatch(
    new RegExp(`^\\d{${PRODUCT_CONFIG.accounts.confirmationCodeDigits}}$`)
  );
  expect(requests.map(request => `${request.method} ${request.path}`)).toEqual([
    'POST /auth/password-resets',
  ]);
});

test('F-17 AC-1: the next step asks for the code, the new password and its confirmation', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const reset = new PasswordResetPage(page);
  await reset.open();
  await reset.enterEmailForCode(user.email);

  await expect(reset.code.cells).toHaveCount(PRODUCT_CONFIG.accounts.confirmationCodeDigits);
  await expect(reset.newPassword).toBeVisible();
  await expect(reset.confirmation).toBeVisible();
  await expect(reset.save).toBeDisabled();
});

test('F-17 AC-1: the right code with a new password and its confirmation finishes the reset', async ({
  page,
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const requests = recordApiRequests(page);
  const reset = new PasswordResetPage(page);
  await reset.openStep(ResetStep.Done, api, user.email);

  await expect(page.getByText(RESET_TEXT.doneNotice)).toBeVisible();
  await expect(reset.doneLink).toBeVisible();
  expect(requests.map(request => `${request.method} ${request.path}`)).toContain(
    'POST /auth/password-resets/confirm'
  );
});

test('F-17 AC-1: the done step leads to the sign-in page', async ({ page, api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const reset = new PasswordResetPage(page);
  await reset.openStep(ResetStep.Done, api, user.email);
  await reset.doneLink.click();

  await expect(page).toHaveURL(AppRoute.Login);
});

test('F-17 AC-1: the user signs in with the new password', async ({ page, api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });
  const reset = new PasswordResetPage(page);
  const password = await reset.openStep(ResetStep.Done, api, user.email);
  await reset.doneLink.click();
  const signIn = new SignInPage(page);
  await signIn.signIn({ email: user.email, password });

  await signIn.waitToLeave();
  await expect(page).toHaveURL(AppRoute.Profile);
  const session = await keepSignedInUser(page, made);
  expect(session.user.email).toBe(user.email);
});
