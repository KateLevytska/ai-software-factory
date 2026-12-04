import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import { AccountRole, AccountStatus } from '../support/accounts.ts';
import { createHotel } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { LONGEST_EMAIL } from '../support/registration.ts';
import { buildPaddedTokenEmail, registerListedAccount } from '../support/staff-cast.ts';
import { createStaffTarget } from '../support/staff-status.ts';
import { buildTokenEmail, listInvitationEmails } from '../support/staff.ts';
import { ROLE_WORD } from '../support/header-texts.ts';
import { buildStaffCount, STAFF_TEXT, STATUS_WORD } from '../support/staff-texts.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, hotels, staffRoom);
const MALFORMED_EMAIL = 'guest@hotel';

test('F-36 AC-2: «Додати» opens a dialog with the e-mail and the role, and its action is off until they are filled', async ({
  page,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);

  await staffPage.openAddDialog();

  await expect(staffPage.emailField).toBeVisible();
  await expect(staffPage.roleField).toBeVisible();
  await expect(staffPage.addSubmit).toBeDisabled();
});

test('F-36 AC-2: the hotel field appears when the role is a receptionist and not for an admin', async ({
  page,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await staffPage.openAddDialog();
  await staffPage.choose(staffPage.roleField, ROLE_WORD[AccountRole.Admin]);
  await expect(staffPage.hotelField).toHaveCount(0);

  await staffPage.choose(staffPage.roleField, ROLE_WORD[AccountRole.Receptionist]);

  await expect(staffPage.hotelField).toBeVisible();
});

test('F-36 AC-2: an added admin is announced and is in the list as invited', async ({
  page,
  api,
  staff,
}) => {
  const email = buildTokenEmail(staff.word, 'new');
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 1);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({ email, role: ROLE_WORD[AccountRole.Admin] });

  await staffPage.addSubmit.click();

  await expect(staffPage.addedToast).toContainText(`Код для входу надіслано на ${email}`);
  await registerListedAccount(api, staff, email);
  await expect(staffPage.addDialog).toBeHidden();
  await expect(staffPage.locateText(buildStaffCount(2))).toBeVisible();
  const row = staffPage.locateRow(email);
  await expect(row.getByRole('cell', { name: STATUS_WORD[AccountStatus.Invited] })).toBeVisible();
  await expect(row.getByRole('cell', { name: ROLE_WORD[AccountRole.Admin] })).toBeVisible();
});

test('F-36 AC-2: an added account is sent its invitation code by e-mail', async ({
  page,
  api,
  staff,
}) => {
  const email = buildTokenEmail(staff.word, 'mail');
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 1);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({ email, role: ROLE_WORD[AccountRole.Admin] });

  await staffPage.addSubmit.click();

  await expect(staffPage.addedToast).toBeVisible();
  await registerListedAccount(api, staff, email);
  await expect.poll(async () => (await listInvitationEmails(api, email)).length).toBe(1);
});

test('F-36 AC-2: an added receptionist is in the list as invited with the hotel chosen', async ({
  page,
  api,
  desk,
  staff,
}) => {
  const hotel = await createHotel(api, desk);
  const email = buildTokenEmail(staff.word, 'rec');
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 1);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({
    email,
    role: ROLE_WORD[AccountRole.Receptionist],
    hotel: hotel.name,
  });

  await staffPage.addSubmit.click();

  await expect(staffPage.addedToast).toBeVisible();
  await registerListedAccount(api, staff, email);
  const row = staffPage.locateRow(email);
  await expect(row.getByRole('cell', { name: hotel.name, exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: ROLE_WORD[AccountRole.Receptionist] })).toBeVisible();
  await expect(row.getByRole('cell', { name: STATUS_WORD[AccountStatus.Invited] })).toBeVisible();
});

test('F-36 AC-2: with domain.staff.hotelsPerReceptionist «one» a second hotel replaces the first', async ({
  page,
  api,
  desk,
  staff,
}) => {
  expect(PRODUCT_CONFIG.domain.staff.hotelsPerReceptionist).toBe('one');
  const first = await createHotel(api, desk);
  const second = await createHotel(api, desk);
  const email = buildTokenEmail(staff.word, 'one');
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 1);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({
    email,
    role: ROLE_WORD[AccountRole.Receptionist],
    hotel: first.name,
  });
  await staffPage.chooseHotel(second.name);

  await staffPage.addSubmit.click();

  await expect(staffPage.addedToast).toBeVisible();
  await registerListedAccount(api, staff, email);
  const row = staffPage.locateRow(email);
  await expect(row.getByRole('cell', { name: second.name, exact: true })).toBeVisible();
  await expect(row).not.toContainText(first.name);
});

test('F-36 AC-2: a receptionist cannot be added without a hotel', async ({ page, staff }) => {
  const staffPage = new StaffListPage(page);
  const requests = recordApiRequests(page);
  await staffPage.openAs(staff);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({
    email: buildTokenEmail(staff.word, 'nohotel'),
    role: ROLE_WORD[AccountRole.Receptionist],
  });

  await staffPage.hotelField.click();
  await staffPage.addDialog.getByRole('heading', { name: STAFF_TEXT.addTitle }).click();

  await expect(staffPage.locateFieldReason(STAFF_TEXT.hotelRequired)).toBeVisible();
  await expect(staffPage.addSubmit).toBeDisabled();
  expect(requests.filter(request => request.method === 'POST')).toEqual([]);
});

const REFUSED_STAFF_EMAILS = [
  { name: 'has no dot in its domain', email: MALFORMED_EMAIL, reason: STAFF_TEXT.emailInvalid },
  {
    name: `is longer than ${LONGEST_EMAIL} characters`,
    email: buildPaddedTokenEmail('x', LONGEST_EMAIL + 1),
    reason: STAFF_TEXT.emailTooLong,
  },
];

for (const row of REFUSED_STAFF_EMAILS) {
  test(`F-36 AC-2: an e-mail that ${row.name} shows its error and sends nothing @BKG-AUTH-002`, async ({
    page,
    staff,
  }) => {
    const staffPage = new StaffListPage(page);
    const requests = recordApiRequests(page);
    await staffPage.openAs(staff);
    await staffPage.openAddDialog();
    await staffPage.choose(staffPage.roleField, ROLE_WORD[AccountRole.Admin]);

    await staffPage.emailField.fill(row.email);
    await staffPage.emailField.press('Enter');
    await staffPage.emailField.blur();

    await expect(staffPage.locateFieldReason(row.reason)).toBeVisible();
    await expect(staffPage.addSubmit).toBeDisabled();
    await expect(staffPage.addDialog).toBeVisible();
    expect(requests.filter(request => request.method === 'POST')).toEqual([]);
  });
}

test('F-36 AC-2: an e-mail of exactly the longest length is accepted by the form @BKG-AUTH-002', async ({
  page,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await staffPage.openAddDialog();
  await staffPage.choose(staffPage.roleField, ROLE_WORD[AccountRole.Admin]);

  await staffPage.emailField.fill(buildPaddedTokenEmail('x', LONGEST_EMAIL));
  await staffPage.emailField.blur();

  await expect(staffPage.locateFieldReason(STAFF_TEXT.emailInvalid)).toHaveCount(0);
  await expect(staffPage.addSubmit).toBeEnabled();
});

test('F-36 AC-2: an e-mail that has an account shows the reason at the field and keeps the entered values @BKG-STAFF-001', async ({
  page,
  api,
  staff,
}) => {
  const taken = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'taken' });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 2);
  await staffPage.openAddDialog();
  await staffPage.enterAddForm({ email: taken.email, role: ROLE_WORD[AccountRole.Admin] });

  await staffPage.addSubmit.click();

  await expect(staffPage.locateFieldReason(STAFF_TEXT.emailTaken)).toBeVisible();
  await expect(staffPage.addDialog).toBeVisible();
  await expect(staffPage.emailField).toHaveValue(taken.email);
  await expect(staffPage.roleField).toContainText(ROLE_WORD[AccountRole.Admin]);
  await expect(staffPage.addedToast).toHaveCount(0);
  await expect(staffPage.locateText(buildStaffCount(2))).toBeVisible();
});
