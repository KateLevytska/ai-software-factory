import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { buildPersonName } from '../support/header-texts.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { readStoredProfile } from '../support/profile-photo.ts';
import {
  buildNameWithRole,
  PROFILE_TEXT,
  REFUSED_FIRST_NAME,
  REFUSED_LAST_NAME,
  REFUSED_PHONE,
} from '../support/profile-texts.ts';
import { REGISTER_NAME_FIELDS } from '../support/register-texts.ts';
import { HeaderPage } from './header.page.ts';
import { ProfilePage } from './profile.page.ts';

const INVALID_PROFILE_FIELDS = [
  {
    name: 'first name',
    data: { firstName: REFUSED_FIRST_NAME },
    reason: REGISTER_NAME_FIELDS[0].rule,
  },
  {
    name: 'last name',
    data: { lastName: REFUSED_LAST_NAME },
    reason: REGISTER_NAME_FIELDS[1].rule,
  },
  { name: 'phone', data: { phone: REFUSED_PHONE }, reason: PROFILE_TEXT.phoneInvalid },
] as const;

test('F-23 AC-2: the first name, last name and phone are saved together', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  const names = buildPersonName(buildLetterToken());
  const phone = buildPhone();
  await profile.saveData({ ...names, phone });

  const stored = await readStoredProfile(page, api, made);
  expect([stored.firstName, stored.lastName, stored.phone]).toEqual([
    names.firstName,
    names.lastName,
    phone,
  ]);
});

test('F-23 AC-2: the saved values are still in the form after a reload', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  const names = buildPersonName(buildLetterToken());
  const phone = buildPhone();
  await profile.saveData({ ...names, phone });
  await page.reload();

  await expect(profile.firstName).toHaveValue(names.firstName);
  await expect(profile.lastName).toHaveValue(names.lastName);
  await expect(profile.phone).toHaveValue(phone);
});

test('F-23 AC-2: the header shows the new name at once, without a reload', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  const before = buildPersonName(buildLetterToken());
  const after = buildPersonName(buildLetterToken());
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made }, { role: AccountRole.Customer, ...before });
  await profile.saveData({ ...after, phone: buildPhone() });
  await header.openUserMenu();

  await expect(header.locateMenuLine(buildNameWithRole(after, AccountRole.Customer))).toBeVisible();
  await expect(header.locateMenuLine(new RegExp(before.firstName))).toHaveCount(0);
});

test('F-23 AC-2: the card shows the new name with the role at once, without a reload', async ({
  page,
  api,
  made,
}) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });
  const names = buildPersonName(buildLetterToken());
  await profile.saveData({ ...names, phone: buildPhone() });

  await expect(
    profile.locateNameWithRole(buildNameWithRole(names, AccountRole.Customer))
  ).toBeVisible();
});

test('F-23 AC-2: the form shows no error before any input', async ({ page, api, made }) => {
  const profile = new ProfilePage(page);
  await profile.signInAndOpen({ api, made });

  await expect(profile.save).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

for (const row of INVALID_PROFILE_FIELDS) {
  test(`F-23 AC-2: a ${row.name} outside its format switches «Зберегти» off`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.enterPersonalData(row.data);

    await expect(profile.save).toBeDisabled();
  });

  test(`F-23 AC-2: a ${row.name} outside its format shows its error once the field is left`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.enterPersonalDataAndLeave(row.data);

    await expect(profile.locateAlert(row.reason)).toBeVisible();
  });

  test(`F-23 AC-2: a ${row.name} outside its format sends no request`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    const requests = recordApiRequests(page);
    await profile.enterPersonalData(row.data);
    await profile.lastName.press('Enter');
    await profile.enterPersonalDataAndLeave(row.data);
    await expect(profile.locateAlert(row.reason)).toBeVisible();

    expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
    await expect(profile.locateToast(PROFILE_TEXT.savedTitle)).toHaveCount(0);
  });

  test(`F-23 AC-2: the error of a ${row.name} goes away when it is corrected`, async ({
    page,
    api,
    made,
  }) => {
    const profile = new ProfilePage(page);
    await profile.signInAndOpen({ api, made });
    await profile.enterPersonalDataAndLeave(row.data);
    await expect(profile.locateAlert(row.reason)).toBeVisible();
    await profile.enterPersonalDataAndLeave({
      firstName: 'Ivan',
      lastName: 'Koval',
      phone: buildPhone(),
    });

    await expect(profile.locateAlert(row.reason)).toHaveCount(0);
    await expect(profile.save).toBeEnabled();
  });
}
