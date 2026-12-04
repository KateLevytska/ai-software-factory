import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import {
  readRegistrationCode,
  registerCustomer,
  type RegistrationBody,
} from '../support/registration.ts';
import { buildCodeSentText, CODE_STEP_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { CodeStepPage } from './code-step.page.ts';
import { SignInPage } from './sign-in.page.ts';

/** A customer registered through the API has not confirmed the e-mail; they sign in on `/login` and the code step opens. */
async function signInUnconfirmed(visit: {
  page: Page;
  api: APIRequestContext;
}): Promise<RegistrationBody> {
  const registration = await registerCustomer(visit.api);
  const signIn = new SignInPage(visit.page);
  await signIn.open();
  await signIn.signIn(registration);
  await new CodeStepPage(visit.page).waitToOpen();
  return registration;
}

test('F-16 AC-5: signing in with an unconfirmed e-mail opens the code step', async ({
  page,
  api,
}) => {
  const registration = await signInUnconfirmed({ page, api });

  await expect(page).toHaveURL(AppRoute.Login);
  await expect(page.getByText(CODE_STEP_TEXT.signInNotice)).toBeVisible();
  await expect(page.getByText(buildCodeSentText(registration.email))).toBeVisible();
});

test('F-16 AC-5: the right code signs in', async ({ page, api, made }) => {
  const registration = await signInUnconfirmed({ page, api });
  await new CodeStepPage(page).enterCode(await readRegistrationCode(api, registration.email));

  await new SignInPage(page).waitToLeave();
  await expect(page).toHaveURL(AppRoute.Profile);
  await keepSignedInUser(page, made);
});
