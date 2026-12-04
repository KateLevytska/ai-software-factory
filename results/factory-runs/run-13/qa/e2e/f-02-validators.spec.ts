import { expect, test } from '../support/fixtures/browser.ts';
import { generateStrongPassword, joinEmail } from '../support/accounts.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { expectRequirementsUnmet, UNMET_REQUIREMENTS } from '../support/password-requirements.ts';
import { INVALID_PHONES } from '../support/profile.ts';
import { readStoredProfile } from '../support/profile-photo.ts';
import { PROFILE_TEXT, takeRowAt } from '../support/profile-texts.ts';
import { REGISTER_NAME_FIELDS, REGISTER_TEXT } from '../support/register-texts.ts';
import {
  INVALID_PERSON_NAMES,
  VALID_PERSON_NAMES,
  WEAK_PASSWORDS,
} from '../support/registration.ts';
import { ProfilePage } from './profile.page.ts';
import { SignInPage } from './sign-in.page.ts';

const NONEMPTY_INVALID_PHONES = INVALID_PHONES.filter(row => row.phone !== '');
const REFUSED_NAMES = INVALID_PERSON_NAMES.filter(row => row.name !== 'is empty');
const VALID_EMAIL = joinEmail('guest', 'hotel.ua');
const INVALID_EMAIL = joinEmail('guest', 'hotel');
/**
 * The accepted password is proven by f-23-profile-password.spec.ts (F-23 AC-4: the success test and the
 * shortest and the longest password), and every other weak row of WEAK_PASSWORDS by its table there.
 */
const NO_SPECIAL_CHARACTER_AT = 3;
const NO_SPECIAL_CHARACTER = takeRowAt(WEAK_PASSWORDS, NO_SPECIAL_CHARACTER_AT);
const UNMET_WITHOUT_SPECIAL_CHARACTER = takeRowAt(UNMET_REQUIREMENTS, NO_SPECIAL_CHARACTER_AT);

for (const row of REFUSED_NAMES) {
  test(`F-02 AC-5: a first name that ${row.name} is refused`, async ({ page, api, made }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.enterPersonalDataAndLeave({ firstName: row.build() });

    await expect(profile.locateAlert(REGISTER_NAME_FIELDS[0].rule)).toBeVisible();
    await expect(profile.save).toBeDisabled();
  });
}

for (const row of VALID_PERSON_NAMES) {
  test(`F-02 AC-5: a last name that is ${row.name} is accepted`, async ({ page, api, made }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    const lastName = row.build();
    await profile.lastName.fill(lastName);
    await expect(profile.save).toBeEnabled();
    await profile.save.click();
    await expect(profile.locateToast(PROFILE_TEXT.savedTitle)).toBeVisible();

    expect((await readStoredProfile(page, api, made)).lastName).toBe(lastName);
  });
}

for (const row of NONEMPTY_INVALID_PHONES) {
  test(`F-02 AC-5: a ${row.name} is refused`, async ({ page, api, made }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.enterPersonalDataAndLeave({ phone: row.phone });

    await expect(profile.locateAlert(PROFILE_TEXT.phoneInvalid)).toBeVisible();
    await expect(profile.save).toBeDisabled();
  });
}

test('F-02 AC-5: a phone in the international form of the product is accepted', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  const phone = buildPhone();
  await profile.phone.fill(phone);
  await expect(profile.save).toBeEnabled();
  await profile.save.click();
  await expect(profile.locateToast(PROFILE_TEXT.savedTitle)).toBeVisible();

  expect((await readStoredProfile(page, api, made)).phone).toBe(phone);
});

test('F-02 AC-5: a password without a special character is refused', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  const user = await profile.signInAndOpen({ api, made });
  await profile.openPasswordDialog();
  await profile.enterPassword({ current: user.password, next: NO_SPECIAL_CHARACTER.build() });

  await expectRequirementsUnmet(profile.requirements, UNMET_WITHOUT_SPECIAL_CHARACTER);
  await expect(profile.submitPassword).toBeDisabled();
});

test('F-02 AC-5: an e-mail without the dot of the domain is refused', async ({ page }) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.email.fill(INVALID_EMAIL);
  await signIn.email.blur();

  await expect(
    page.getByRole('alert').filter({ hasText: REGISTER_TEXT.emailInvalid })
  ).toBeVisible();
});

test('F-02 AC-5: an e-mail with a domain is accepted', async ({ page }) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.email.fill(VALID_EMAIL);
  await signIn.password.fill(generateStrongPassword());
  await signIn.email.blur();

  await expect(signIn.submit).toBeEnabled();
  await expect(page.getByRole('alert').filter({ hasText: REGISTER_TEXT.emailInvalid })).toHaveCount(
    0
  );
});
