import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, type Made } from '../support/accounts.ts';
import { buildRegistration, listCodeEmails } from '../support/registration.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';

interface TakenAttempt {
  register: RegisterPage;
  email: string;
}

/** A person with an account exists; a visitor tries to register with that e-mail, and the page shows the reason. */
async function createTakenAttempt(visit: {
  page: Page;
  api: APIRequestContext;
  made: Made;
}): Promise<TakenAttempt> {
  const owner = await createTestUser(visit.api, visit.made, { role: AccountRole.Customer });
  const register = new RegisterPage(visit.page);
  await register.open();
  await register.register(buildRegistration({ email: owner.email }));
  await expect(register.locateAlert(REGISTER_TEXT.emailTaken)).toBeVisible();
  return { register, email: owner.email };
}

test('F-16 AC-3: an e-mail that has an account shows the reason at the e-mail', async ({
  page,
  api,
  made,
}) => {
  const { register } = await createTakenAttempt({ page, api, made });

  await expect(register.email).toHaveAttribute('aria-invalid', 'true');
  await expect(register.email).toHaveAccessibleDescription(REGISTER_TEXT.emailTaken);
});

test('F-16 AC-3: the taken e-mail keeps the visitor on the form and gets no code', async ({
  page,
  api,
  made,
}) => {
  const { register, email } = await createTakenAttempt({ page, api, made });

  await expect(register.heading).toBeVisible();
  await expect(new CodeStepPage(page).heading).toHaveCount(0);
  await expect.poll(async () => listCodeEmails(api, email)).toEqual([]);
});
