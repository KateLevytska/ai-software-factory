import { expect, mergeTests } from '@playwright/test';
import { AccountRole, AccountStatus, createTestUser, generateEmail } from '../support/accounts.ts';
import type { PageVisit } from '../support/admin-journey.ts';
import { ROLE_WORD } from '../support/header-texts.ts';
import { ACTION_WORDS, STAFF_TEXT, STATUS_WORD } from '../support/staff-texts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { buildLetterToken, createOwnedHotel } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { changeStaffStatus, createStaffTarget, StaffAction } from '../support/staff-status.ts';
import { AdminStaffPage } from './admin-staff.page.ts';

const test = mergeTests(browser, rooms);

async function openStaffAsAdmin(visit: PageVisit): Promise<AdminStaffPage> {
  await createBrowserUserSession(visit, AccountRole.Admin);
  const staff = new AdminStaffPage(visit.page);
  await staff.open();
  return staff;
}

test('F-36 AC-1: a row shows the name, e-mail, role, hotel and status in words @BKG-STAFF-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const lastName = buildLetterToken();
  const receptionist = await createTestUser(api, made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
    firstName: 'Олена',
    lastName,
  });
  const hotel = await createOwnedHotel(admin, made, { receptionistIds: [receptionist.id] });
  const staff = await openStaffAsAdmin({ page, api, made });
  const row = await staff.findRow(receptionist.email);

  await expect(row).toContainText(new RegExp(`олена\\s+${lastName}`, 'i'));
  await expect(row).toContainText(ROLE_WORD[AccountRole.Receptionist]);
  await expect(row).toContainText(hotel.name);
  await expect(row).toContainText(STATUS_WORD[AccountStatus.Active]);
});

test('F-36 AC-1: the search narrows the list to the accounts that match @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const wanted = await createStaffTarget(api, made);
  const other = await createStaffTarget(api, made);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.searchFor(wanted.email);

  await expect(page.getByRole('row').filter({ hasText: wanted.email })).toHaveCount(1);
  await expect(page.getByRole('row').filter({ hasText: other.email })).toHaveCount(0);
});

test('F-36 AC-1: pressing a sortable header turns the sort of the list @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const staff = await openStaffAsAdmin({ page, api, made });
  const header = page.getByRole('columnheader', { name: STAFF_TEXT.nameColumn });
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await header.getByRole('button').click();

  await expect(header).toHaveAttribute('aria-sort', 'descending');
  await expect(staff.heading).toBeVisible();
});

test('F-36 AC-1: the status filter keeps the accounts of the status @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const blocked = await createStaffTarget(api, made, { status: AccountStatus.Blocked });
  const active = await createStaffTarget(api, made);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.filterByStatus(STATUS_WORD[AccountStatus.Blocked]);
  await staff.searchFor(blocked.email);
  await expect(page.getByRole('row').filter({ hasText: blocked.email })).toHaveCount(1);

  await staff.searchFor(active.email);
  await expect(page.getByRole('row').filter({ hasText: active.email })).toHaveCount(0);
});

test('F-36 AC-1: an archived account is in the archive tab and not in the staff tab @BKG-STAFF-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const target = await createStaffTarget(api, made);
  await changeStaffStatus(api, admin.token ?? '', {
    action: StaffAction.Archive,
    ids: [target.id],
  });
  const staff = await openStaffAsAdmin({ page, api, made });
  const row = await staff.expectOnlyInArchive(target.email);
  await expect(row.getByRole('checkbox')).toHaveCount(0);
});

test('F-36 AC-2: a malformed e-mail shows its error and sends nothing @BKG-AUTH-002', async ({
  page,
  api,
  made,
}) => {
  const staff = await openStaffAsAdmin({ page, api, made });
  const requests = recordApiRequests(page);
  await staff.openAddDialog();
  await staff.locateDialogEmail().fill('guest@hotel');
  await staff.locateDialogEmail().blur();

  await expect(staff.dialog.getByText(STAFF_TEXT.emailInvalid)).toBeVisible();
  await expect(staff.addInDialog).toBeDisabled();
  expect(requests.filter(request => request.method === 'POST')).toEqual([]);
});

test('F-36 AC-2: a receptionist needs a hotel, so «Додати» stays disabled until one is chosen @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.openAddDialog();
  await staff.locateDialogEmail().fill(generateEmail());
  await staff.chooseRole(ROLE_WORD[AccountRole.Receptionist]);

  await expect(staff.dialog.getByRole('combobox', { name: STAFF_TEXT.hotelLabel })).toBeVisible();
  await expect(staff.addInDialog).toBeDisabled();
});

test('F-36 AC-2: an e-mail that has an account shows the reason at the field and keeps the values @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const existing = await createStaffTarget(api, made);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.openAddDialog();
  await staff.locateDialogEmail().fill(existing.email);
  await staff.chooseRole(ROLE_WORD[AccountRole.Admin]);
  await staff.addInDialog.click();

  await expect(staff.dialog.getByText(STAFF_TEXT.emailTaken)).toBeVisible();
  await expect(staff.locateDialogEmail()).toHaveValue(existing.email);
});

test('F-36 AC-2: an admin added by e-mail is in the list as invited @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const email = generateEmail();
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.openAddDialog();
  await staff.locateDialogEmail().fill(email);
  await staff.chooseRole(ROLE_WORD[AccountRole.Admin]);
  await staff.addInDialog.click();
  await expect(staff.dialog).toBeHidden();

  await staff.expectStatus(email, STATUS_WORD[AccountStatus.Invited]);
});

test('F-36 AC-3: «Заблокувати» asks first and cancelling changes nothing @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const target = await createStaffTarget(api, made);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.selectRow(target.email);
  await staff.askFor(ACTION_WORDS[StaffAction.Block].button);
  await staff.dialog.getByRole('button', { name: STAFF_TEXT.cancel, exact: true }).click();

  await expect(staff.dialog).toBeHidden();
  await staff.expectStatus(target.email, STATUS_WORD[AccountStatus.Active]);
});

test('F-36 AC-3: a confirmed «Розблокувати» makes a blocked account active @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const target = await createStaffTarget(api, made, { status: AccountStatus.Blocked });
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.changeStatus(target.email, ACTION_WORDS[StaffAction.Unblock].button);

  await staff.expectStatus(target.email, STATUS_WORD[AccountStatus.Active]);
});

test('F-36 AC-3: several selected accounts are blocked together @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const lastName = buildLetterToken();
  const options = { role: AccountRole.Receptionist, status: AccountStatus.Active, lastName };
  const first = await createTestUser(api, made, options);
  const second = await createTestUser(api, made, options);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.searchFor(lastName);
  // the header row and the two accounts: the search has settled
  await expect(page.getByRole('row')).toHaveCount(3);
  await staff.selectVisibleRow(first.email);
  await staff.selectVisibleRow(second.email);
  await expect(staff.selectionBar).toContainText(/Вибрано\s+2\s+з\s+2/);
  await staff.askFor(ACTION_WORDS[StaffAction.Block].button);
  await staff.dialog
    .getByRole('button', { name: ACTION_WORDS[StaffAction.Block].button, exact: true })
    .click();
  await expect(staff.dialog).toBeHidden();

  await staff.expectStatus(first.email, STATUS_WORD[AccountStatus.Blocked]);
  await staff.expectStatus(second.email, STATUS_WORD[AccountStatus.Blocked]);
});

test('F-36 AC-3: an archived account leaves the staff tab and has no action in the archive @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const target = await createStaffTarget(api, made);
  const staff = await openStaffAsAdmin({ page, api, made });
  await staff.changeStatus(target.email, ACTION_WORDS[StaffAction.Archive].button);
  await staff.expectOnlyInArchive(target.email);
  await expect(
    page.getByRole('button', { name: ACTION_WORDS[StaffAction.Block].button, exact: true })
  ).toHaveCount(0);
});

test('F-36 AC-4: blocking oneself is refused with the reason in words and changes nothing @BKG-STAFF-001', async ({
  page,
  api,
  made,
}) => {
  const session = await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const staff = new AdminStaffPage(page);
  await staff.open();
  await staff.changeStatus(session.user.email, ACTION_WORDS[StaffAction.Block].button);

  await expect(
    page.getByRole('alert').filter({ hasText: STAFF_TEXT.selfRefusedTitle })
  ).toBeVisible();
  await staff.expectStatus(session.user.email, STATUS_WORD[AccountStatus.Active]);
});
