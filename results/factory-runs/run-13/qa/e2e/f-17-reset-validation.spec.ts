import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import {
  AccountRole,
  createTestUser,
  generateStrongPassword,
  type Made,
} from '../support/accounts.ts';
import { recordApiRequests, type ApiRequest } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildEmailAtLength,
  buildOtherCode,
  buildPasswordOfLength,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import { CODE_STEP_TEXT, EMAIL_TOO_LONG, REGISTER_TEXT } from '../support/register-texts.ts';
import { buildUnissuedCode, readPasswordResetCode } from '../support/password-reset.ts';
import { PasswordResetPage, ResetStep } from './password-reset.page.ts';

const CONFIRM_PATH = '/auth/password-resets/confirm';

const ACCEPTED_PASSWORDS = [
  { name: 'minimum', length: PRODUCT_CONFIG.accounts.password.minLength },
  { name: 'maximum', length: PRODUCT_CONFIG.accounts.password.maxLength },
];

/** The e-mail step still shows, the code step does not, and no request left the page. */
async function expectEmailNotSent(reset: PasswordResetPage, requests: ApiRequest[]): Promise<void> {
  await expect(reset.emailHeading).toBeVisible();
  await expect(reset.codeHeading).toHaveCount(0);
  expect(requests).toEqual([]);
}

/** The code step still shows, the done message does not, and nothing was sent after the given number of requests. */
async function expectNewPasswordNotSent(
  reset: PasswordResetPage,
  requests: ApiRequest[],
  sentBefore: number
): Promise<void> {
  await expect(reset.codeHeading).toBeVisible();
  await expect(reset.doneHeading).toHaveCount(0);
  expect(requests.slice(sentBefore)).toEqual([]);
}

/** Opens the code step for a new account's e-mail; returns the e-mail and how many requests were sent so far. */
async function openCodeStep(visit: {
  page: Page;
  api: APIRequestContext;
  made: Made;
}): Promise<{ reset: PasswordResetPage; email: string }> {
  const user = await createTestUser(visit.api, visit.made, { role: AccountRole.Customer });
  const reset = new PasswordResetPage(visit.page);
  await reset.openStep(ResetStep.Code, visit.api, user.email);
  return { reset, email: user.email };
}

for (const row of MALFORMED_EMAILS) {
  test(`F-17 AC-3: an e-mail that ${row.name} shows its error and sends no request @BKG-AUTH-002`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const reset = new PasswordResetPage(page);
    await reset.open();
    await reset.email.fill(row.email);
    await reset.email.press('Enter');
    await reset.email.blur();

    const reason = row.email.length > LONGEST_EMAIL ? EMAIL_TOO_LONG : REGISTER_TEXT.emailInvalid;
    await expect(page.getByRole('alert').filter({ hasText: reason })).toBeVisible();
    await expect(reset.email).toHaveAttribute('aria-invalid', 'true');
    await expect(reset.request).toBeDisabled();
    await expectEmailNotSent(reset, requests);
  });
}

test(`F-17 AC-3: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  page,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  const reset = new PasswordResetPage(page);
  await reset.open();
  await reset.email.fill(email);
  await reset.email.blur();

  await expect(reset.request).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const row of WEAK_PASSWORDS) {
  test(`F-17 AC-3: a new password that ${row.name} shows its error and sends no request @BKG-AUTH-003`, async ({
    page,
    api,
    made,
  }) => {
    const requests = recordApiRequests(page);
    const { reset } = await openCodeStep({ page, api, made });
    const sentBefore = requests.length;
    await reset.code.typeCode(buildUnissuedCode());
    await reset.enterNewPassword(row.build());
    await reset.confirmation.press('Enter');
    await reset.confirmation.blur();

    await expect(
      page.getByRole('alert').filter({ hasText: REGISTER_TEXT.strengthReason })
    ).toBeVisible();
    await expect(reset.newPassword).toHaveAttribute('aria-invalid', 'true');
    await expectNewPasswordNotSent(reset, requests, sentBefore);
  });
}

for (const row of ACCEPTED_PASSWORDS) {
  test(`F-17 AC-3: a new password of the ${row.name} length is accepted @BKG-AUTH-003`, async ({
    page,
    api,
    made,
  }) => {
    const { reset } = await openCodeStep({ page, api, made });
    const password = buildPasswordOfLength(row.length);
    expect(password).toHaveLength(row.length);
    await reset.code.typeCode(buildUnissuedCode());
    await reset.enterNewPassword(password);
    await reset.confirmation.blur();

    await expect(reset.save).toBeEnabled();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('F-17 AC-3: a different confirmation shows its error and sends no request', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const { reset } = await openCodeStep({ page, api, made });
  const sentBefore = requests.length;
  await reset.code.typeCode(buildUnissuedCode());
  await reset.enterNewPassword(generateStrongPassword(), generateStrongPassword());
  await reset.confirmation.press('Enter');
  await reset.confirmation.blur();

  await expect(
    page.getByRole('alert').filter({ hasText: REGISTER_TEXT.confirmationMismatch })
  ).toBeVisible();
  await expect(reset.confirmation).toHaveAttribute('aria-invalid', 'true');
  await expectNewPasswordNotSent(reset, requests, sentBefore);
});

test('F-17 AC-3: a wrong code shows the reason at the code and no new password is set', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const { reset, email } = await openCodeStep({ page, api, made });
  const wrong = buildOtherCode(await readPasswordResetCode(api, email));
  await reset.code.typeCode(wrong);
  await reset.enterNewPassword(generateStrongPassword());
  await reset.save.click();

  await expect(reset.code.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(reset.code.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(reset.codeHeading).toBeVisible();
  await expect(reset.doneHeading).toHaveCount(0);
  expect(requests.map(request => `${request.method} ${request.path}`)).toContain(
    `POST ${CONFIRM_PATH}`
  );
});

test('F-17 AC-3: a code replaced by a newer one shows the reason at the code', async ({
  page,
  api,
  made,
}) => {
  const { reset, email } = await openCodeStep({ page, api, made });
  const replaced = await readPasswordResetCode(api, email);
  await reset.code.resend.click();
  await expect(reset.code.notice).toContainText(CODE_STEP_TEXT.resentTitle);
  await reset.code.typeCode(replaced);
  await reset.enterNewPassword(generateStrongPassword());
  await reset.save.click();

  await expect(reset.code.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(reset.code.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(reset.doneHeading).toHaveCount(0);
});
