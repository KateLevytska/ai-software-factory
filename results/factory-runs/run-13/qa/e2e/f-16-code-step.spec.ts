import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import { buildOtherCode, listCodeEmails, readRegistrationCode } from '../support/registration.ts';
import { buildCodeSentText, buildResentText, CODE_STEP_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';

const EMAILS_AFTER_RESEND = 2;

/** Asks for a new code and waits until the stub mailer has sent it; returns the earlier and the new code. */
async function fetchNewCode(
  page: Page,
  api: APIRequestContext,
  email: string
): Promise<{ earlier: string; latest: string }> {
  const earlier = await readRegistrationCode(api, email);
  await new CodeStepPage(page).resend.click();
  await expect
    .poll(async () => (await listCodeEmails(api, email)).length)
    .toBe(EMAILS_AFTER_RESEND);
  return { earlier, latest: await readRegistrationCode(api, email) };
}

test('F-16 AC-4: the code step names the e-mail the code went to', async ({ page }) => {
  const registration = await new RegisterPage(page).registerUntilCode();

  await expect(page.getByText(buildCodeSentText(registration.email))).toBeVisible();
});

test('F-16 AC-4: a wrong code shows the reason at the code', async ({ page, api }) => {
  const registration = await new RegisterPage(page).registerUntilCode();
  const codeStep = new CodeStepPage(page);
  const right = await readRegistrationCode(api, registration.email);
  await codeStep.enterCode(buildOtherCode(right));

  await expect(codeStep.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(codeStep.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(codeStep.heading).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Register);
});

test('F-16 AC-4: a requested new code is announced', async ({ page, api }) => {
  const registration = await new RegisterPage(page).registerUntilCode();
  await fetchNewCode(page, api, registration.email);

  await expect(new CodeStepPage(page).notice).toContainText(CODE_STEP_TEXT.resentTitle);
});

test('F-16 AC-4: the notice of a new code names the e-mail entered', async ({ page, api }) => {
  const registration = await new RegisterPage(page).registerUntilCode();
  await fetchNewCode(page, api, registration.email);

  await expect(new CodeStepPage(page).notice).toContainText(buildResentText(registration.email));
});

test('F-16 AC-4: the new code is accepted and signs the visitor in', async ({
  page,
  api,
  made,
}) => {
  const registration = await new RegisterPage(page).registerUntilCode();
  const { latest } = await fetchNewCode(page, api, registration.email);
  await new CodeStepPage(page).enterCode(latest);

  await expect(page).toHaveURL(AppRoute.Profile);
  await keepSignedInUser(page, made);
});

test('F-16 AC-4: the earlier code is not accepted after a new one', async ({ page, api }) => {
  const registration = await new RegisterPage(page).registerUntilCode();
  const { earlier } = await fetchNewCode(page, api, registration.email);
  const codeStep = new CodeStepPage(page);
  await codeStep.enterCode(earlier);

  await expect(codeStep.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(codeStep.heading).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Register);
});
