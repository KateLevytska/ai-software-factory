import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { generateStrongPassword, sendSignIn } from '../support/accounts.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { expectRequirementsUnmet, UNMET_REQUIREMENTS } from '../support/password-requirements.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';
import { buildPasswordOfLength, WEAK_PASSWORDS } from '../support/registration.ts';
import { ProfilePage } from './profile.page.ts';

/** Sign-ins refused with 401 count towards the IP's lock (DEF-SEC-01): the guard resets them before and after each test. */
const test = mergeTests(browser, lockout);
const LENGTHS = PRODUCT_CONFIG.accounts.password;
const BOUNDARY_LENGTHS = [
  { name: 'shortest', length: LENGTHS.minLength },
  { name: 'longest', length: LENGTHS.maxLength },
];

test('F-23 AC-4: a correct current password, a new one and its confirmation change the password', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  const next = generateStrongPassword();
  await profile.openPasswordDialog();
  await profile.enterPassword({ current: user.password, next });
  await profile.submitPassword.click();
  await expect(profile.locateToast(PROFILE_TEXT.changedTitle)).toBeVisible();
  await expect(profile.dialog).toHaveCount(0);

  expect((await sendSignIn(api, user.email, next)).status()).toBe(HttpStatus.Ok);
  expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Unauthorized);
});

for (const row of BOUNDARY_LENGTHS) {
  test(`F-23 AC-4: the ${row.name} new password of ${row.length} characters is accepted @BKG-AUTH-003`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    const user = await profile.signInAndOpen({ api, made });
    const next = buildPasswordOfLength(row.length);
    await profile.openPasswordDialog();
    await profile.enterPassword({ current: user.password, next });
    await profile.submitPassword.click();
    await expect(profile.locateToast(PROFILE_TEXT.changedTitle)).toBeVisible();

    expect((await sendSignIn(api, user.email, next)).status()).toBe(HttpStatus.Ok);
  });
}

test('F-23 AC-4: a wrong current password shows the reason at its field and changes nothing', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  const next = generateStrongPassword();
  await profile.openPasswordDialog();
  await profile.enterPassword({ current: generateStrongPassword(), next });
  await profile.submitPassword.click();

  await expect(profile.currentPassword).toHaveAttribute('aria-invalid', 'true');
  await expect(profile.locateDialogAlert(PROFILE_TEXT.wrongCurrentReason)).toBeVisible();
  await expect(profile.locateToast(PROFILE_TEXT.changedTitle)).toHaveCount(0);
  expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Ok);
  expect((await sendSignIn(api, user.email, next)).status()).toBe(HttpStatus.Unauthorized);
});

test('F-23 AC-4: the dialog shows no error and its action is off before any input', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  await profile.openPasswordDialog();

  await expect(profile.dialog.getByRole('alert')).toHaveCount(0);
  await expect(profile.submitPassword).toBeDisabled();
});

const WEAK_CASES = WEAK_PASSWORDS.map((row, index) => ({
  row,
  unmet: UNMET_REQUIREMENTS[index] ?? [],
}));

for (const { row, unmet } of WEAK_CASES) {
  test(`F-23 AC-4: a new password that ${row.name} leaves its requirement unmet and the action off @BKG-AUTH-003`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    const user = await profile.signInAndOpen({ api, made });
    await profile.openPasswordDialog();
    await profile.enterPassword({ current: user.password, next: row.build() });

    await expectRequirementsUnmet(profile.requirements, unmet);
    await expect(profile.submitPassword).toBeDisabled();
  });
}

test('F-23 AC-4: a weak new password sends no request and keeps the password @BKG-AUTH-003', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  await profile.openPasswordDialog();
  const requests = recordApiRequests(page);
  await profile.enterPassword({
    current: user.password,
    next: buildPasswordOfLength(LENGTHS.minLength - 1),
  });
  await profile.confirmation.press('Enter');
  await expect(profile.submitPassword).toBeDisabled();

  expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
  await expect(profile.locateToast(PROFILE_TEXT.changedTitle)).toHaveCount(0);
  expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Ok);
});

test('F-23 AC-4: a confirmation that differs from the new password shows its reason and the action stays off', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  await profile.openPasswordDialog();
  await profile.enterPassword({
    current: user.password,
    next: generateStrongPassword(),
    confirmation: generateStrongPassword(),
  });

  await expect(profile.locateDialogAlert(PROFILE_TEXT.confirmationMismatch)).toBeVisible();
  await expect(profile.submitPassword).toBeDisabled();
});

test('F-23 AC-4: closing the dialog with «Скасувати» changes nothing', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  await profile.openPasswordDialog();
  const requests = recordApiRequests(page);
  const next = generateStrongPassword();
  await profile.enterPassword({ current: user.password, next });
  await profile.cancelPassword.click();
  await expect(profile.dialog).toHaveCount(0);

  expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
  expect((await sendSignIn(api, user.email, user.password)).status()).toBe(HttpStatus.Ok);
  expect((await sendSignIn(api, user.email, next)).status()).toBe(HttpStatus.Unauthorized);
});
