import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import {
  buildRegistration,
  readRegistrationCode,
  type RegistrationBody,
} from '../support/registration.ts';
import { AppRoute } from '../support/routes.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';
import { ShellPage } from './shell.page.ts';

const REGISTRATIONS_PATH = /\/auth\/registrations$/;
const RETURN_PATH = '/design-system';
/** A visitor registers through the form of `address`, then enters the code of the e-mail. */
async function registerAndConfirm(
  visit: { page: Page; api: APIRequestContext },
  address?: string
): Promise<RegistrationBody> {
  const registration = await new RegisterPage(visit.page).registerUntilCode(address);
  await new CodeStepPage(visit.page).enterCode(
    await readRegistrationCode(visit.api, registration.email)
  );
  return registration;
}
test('F-16 AC-1: a visitor registers, enters the code of the e-mail and lands on /profile', async ({
  page,
  api,
  made,
}) => {
  await registerAndConfirm({ page, api });

  await expect(page).toHaveURL(AppRoute.Profile);
  await expect(new ShellPage(page).signInLink).toBeHidden();
  await keepSignedInUser(page, made);
});

test('F-16 AC-1: with a return path the confirmed visitor lands on it', async ({
  page,
  api,
  made,
}) => {
  await registerAndConfirm(
    { page, api },
    `${AppRoute.Register}?returnUrl=${encodeURIComponent(RETURN_PATH)}`
  );

  await expect(page).toHaveURL(RETURN_PATH);
  await keepSignedInUser(page, made);
});

test('F-16 AC-1: the registration sends the four fields and no role or confirmation', async ({
  page,
}) => {
  const registration = buildRegistration();
  const register = new RegisterPage(page);
  await register.open();
  const sent = page.waitForRequest(
    request =>
      request.method() === 'POST' && REGISTRATIONS_PATH.test(new URL(request.url()).pathname)
  );
  await register.register(registration);

  expect((await sent).postDataJSON()).toEqual(registration);
});

test('F-16 AC-1: the form asks for no role', async ({ page }) => {
  const register = new RegisterPage(page);
  await register.open();

  await expect(register.fields).toHaveCount(5);
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
});

test('F-16 AC-1: the account made is a customer', async ({ page, api, made }) => {
  const registration = await registerAndConfirm({ page, api });
  await expect(page).toHaveURL(AppRoute.Profile);

  const session = await keepSignedInUser(page, made);
  expect(session.user.role).toBe(AccountRole.Customer);
  expect(session.user.email).toBe(registration.email);
});
