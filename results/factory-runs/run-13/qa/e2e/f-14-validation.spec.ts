import { expect, test } from '../support/fixtures/browser.ts';
import { generateEmail, generateStrongPassword, joinEmail } from '../support/accounts.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildEmailAtLength,
  buildPasswordOfLength,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import { EMAIL_TOO_LONG, REGISTER_TEXT } from '../support/register-texts.ts';
import { SignInPage } from './sign-in.page.ts';

const SIGN_IN_PASSWORD_LIMITS = [
  { name: 'minimum', length: PRODUCT_CONFIG.accounts.password.minLength },
  { name: 'maximum', length: PRODUCT_CONFIG.accounts.password.maxLength },
];

test('F-14 AC-2: the empty form shows no error and the action is disabled', async ({ page }) => {
  const signIn = new SignInPage(page);
  await signIn.open();

  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(signIn.submit).toBeDisabled();
});

test('F-14 AC-2: a malformed e-mail shows its error while typing, with the focus still in the field @BKG-AUTH-002', async ({
  page,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.email.fill(joinEmail('guest', 'hotel'));

  await expect(signIn.email).toBeFocused();
  await expect(signIn.locateAlert(REGISTER_TEXT.emailInvalid)).toBeVisible();
  await expect(signIn.email).toHaveAttribute('aria-invalid', 'true');
  await expect(signIn.submit).toBeDisabled();
});

test('F-14 AC-2: a weak password shows its error while typing, with the focus still in the field @BKG-AUTH-003', async ({
  page,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.password.fill(buildPasswordOfLength(PRODUCT_CONFIG.accounts.password.minLength - 1));

  await expect(signIn.password).toBeFocused();
  await expect(signIn.locateAlert(REGISTER_TEXT.strengthReason)).toBeVisible();
  await expect(signIn.password).toHaveAttribute('aria-invalid', 'true');
  await expect(signIn.submit).toBeDisabled();
});

for (const row of MALFORMED_EMAILS) {
  test(`F-14 AC-2: an e-mail that ${row.name} shows its error at the field, disables the action and sends no request @BKG-AUTH-002`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.enterFields(row.email, generateStrongPassword());
    await signIn.password.press('Enter');

    const reason = row.email.length > LONGEST_EMAIL ? EMAIL_TOO_LONG : REGISTER_TEXT.emailInvalid;
    await expect(signIn.locateAlert(reason)).toBeVisible();
    await expect(signIn.email).toHaveAttribute('aria-invalid', 'true');
    await expect(signIn.submit).toBeDisabled();
    await expect(signIn.heading).toBeVisible();
    expect(requests).toEqual([]);
  });
}

for (const row of WEAK_PASSWORDS) {
  test(`F-14 AC-2: a password that ${row.name} shows its error at the field, disables the action and sends no request @BKG-AUTH-003`, async ({
    page,
  }) => {
    const requests = recordApiRequests(page);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.enterFields(generateEmail(), row.build());
    await signIn.password.press('Enter');

    await expect(signIn.locateAlert(REGISTER_TEXT.strengthReason)).toBeVisible();
    await expect(signIn.password).toHaveAttribute('aria-invalid', 'true');
    await expect(signIn.submit).toBeDisabled();
    await expect(signIn.heading).toBeVisible();
    expect(requests).toEqual([]);
  });
}

test('F-14 AC-2: a malformed e-mail does not put the error under the password @BKG-AUTH-002', async ({
  page,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.enterFields(joinEmail('guest', 'hotel'), generateStrongPassword());

  await expect(signIn.locateAlert(REGISTER_TEXT.emailInvalid)).toBeVisible();
  await expect(signIn.locateAlert(REGISTER_TEXT.strengthReason)).toHaveCount(0);
  await expect(signIn.password).not.toHaveAttribute('aria-invalid', 'true');
});

test(`F-14 AC-2: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  page,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.enterFields(email, generateStrongPassword());

  await expect(signIn.submit).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const row of SIGN_IN_PASSWORD_LIMITS) {
  test(`F-14 AC-2: a password of the ${row.name} length is accepted @BKG-AUTH-003`, async ({
    page,
  }) => {
    const password = buildPasswordOfLength(row.length);
    expect(password).toHaveLength(row.length);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.enterFields(generateEmail(), password);

    await expect(signIn.submit).toBeEnabled();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}
