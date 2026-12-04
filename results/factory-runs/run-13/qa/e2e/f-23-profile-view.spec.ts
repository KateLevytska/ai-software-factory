import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, readSession } from '../support/accounts.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { buildPersonName } from '../support/header-texts.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { buildPhoto, PhotoFormat } from '../support/photos.ts';
import { replaceProfilePhoto } from '../support/profile.ts';
import { buildInitials, buildNameWithRole, PROFILE_TEXT } from '../support/profile-texts.ts';
import { HeaderPage } from './header.page.ts';
import { ProfilePage } from './profile.page.ts';

const PROFILE_ROLES = Object.values(AccountRole);
const PROFILE_STAFF_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

for (const role of PROFILE_ROLES) {
  test(`F-23 AC-1: a ${role} sees their first and last name with the role in brackets`, async ({
    page,
    api,
    made,
  }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role, ...names });

    await expect(profile.locateNameWithRole(buildNameWithRole(names, role))).toBeVisible();
  });

  test(`F-23 AC-1: a ${role} sees their e-mail`, async ({ page, api, made }) => {
    const profile = new ProfilePage(page);
    const user = await profile.signInAndOpen({ api, made }, { role });

    await expect(profile.locateEmailRow(user.email)).toBeVisible();
  });

  test(`F-23 AC-1: a ${role} with a confirmed e-mail sees it confirmed`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role, emailConfirmed: true });

    await expect(profile.locateText(PROFILE_TEXT.emailConfirmed)).toBeVisible();
    await expect(profile.locateText(PROFILE_TEXT.emailNotConfirmed)).toHaveCount(0);
  });

  test(`F-23 AC-1: a ${role} sees their phone`, async ({ page, api, made }) => {
    const phone = buildPhone();
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role, phone });

    await expect(profile.phone).toHaveValue(phone);
  });

  test(`F-23 AC-1: a ${role} without a photo sees the initials of their names`, async ({
    page,
    api,
    made,
  }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role, ...names });

    await expect(profile.locateText(buildInitials(names))).toBeVisible();
  });
}

for (const role of PROFILE_ROLES) {
  test(`F-23 AC-1: a ${role} with a photo sees it and not the initials`, async ({
    page,
    api,
    made,
  }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    const user = await profile.signInAndOpen({ api, made }, { role, ...names });
    const token = readSession(user).accessToken;
    const stored = await replaceProfilePhoto(
      api,
      { user, token, made },
      buildPhoto(PhotoFormat.Png)
    );
    await profile.open();

    await profile.expectShowsPhoto(stored.photo?.id ?? '');
    await expect(profile.locateText(buildInitials(names))).toHaveCount(0);
  });
}

test('F-23 AC-1: a customer sees their bookings', async ({ page, api, made }) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });

  await expect(profile.bookingsHeading).toBeVisible();
});

for (const role of PROFILE_STAFF_ROLES) {
  test(`F-23 AC-1: a ${role} sees no bookings`, async ({ page, api, made }) => {
    const names = buildPersonName(buildLetterToken());
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made }, { role, ...names });
    await expect(profile.locateNameWithRole(buildNameWithRole(names, role))).toBeVisible();

    await expect(profile.bookingsHeading).toHaveCount(0);
  });
}

test('F-23 AC-1: a person who signs in after another sees their own data, not the other one @BKG-AUTH-001', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  const first = buildPersonName(buildLetterToken());
  const second = buildPersonName(buildLetterToken());
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...first });
  await header.signOut();
  await header.signInAs({ api, made }, { role: AccountRole.Customer, ...second });
  await profile.open();

  await expect(
    profile.locateNameWithRole(buildNameWithRole(second, AccountRole.Customer))
  ).toBeVisible();
  await expect(profile.firstName).toHaveValue(second.firstName);
  await expect(profile.lastName).toHaveValue(second.lastName);
});
