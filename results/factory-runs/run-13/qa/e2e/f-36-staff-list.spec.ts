import { mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import {
  AccountRole,
  AccountStatus,
  generateStrongPassword,
  signIn,
  type TestUser,
} from '../support/accounts.ts';
import { formatListedDate } from '../support/dates.ts';
import { ROLE_WORD } from '../support/header-texts.ts';
import { createHotel } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  createNamedReceptionist,
  createStaffMembers,
  type StaffRoom,
} from '../support/staff-cast.ts';
import { createStaffTarget } from '../support/staff-status.ts';
import { buildTokenEmail, createInvitedStaff } from '../support/staff.ts';
import {
  buildArchiveCount,
  buildStaffCount,
  FILTER_STATUSES,
  STATUS_WORD,
  STAFF_TEXT,
} from '../support/staff-texts.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, hotels, staffRoom);
const LISTED_LOCALE = PRODUCT_CONFIG.identity.locale;
const LISTED_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.staff;
const FIRST_NAME = 'Olena';
const LAST_NAME = 'Koval';

/** The list opened on two receptionists added one after the other, Zed first and then Abe (opposite orders by date added and by name), and a reader of their order on the page. */
async function openZedAndAbe(visit: {
  page: Page;
  api: APIRequestContext;
  staff: StaffRoom;
}): Promise<{
  staffPage: StaffListPage;
  zed: TestUser;
  abe: TestUser;
  readOrder: () => Promise<string[]>;
}> {
  const { api, staff } = visit;
  const zed = await createStaffTarget(api, staff.made, {
    token: staff.word,
    suffix: 'z',
    firstName: 'Zed',
    lastName: 'Qa',
  });
  const abe = await createStaffTarget(api, staff.made, {
    token: staff.word,
    suffix: 'a',
    firstName: 'Abe',
    lastName: 'Qa',
  });
  const staffPage = new StaffListPage(visit.page);
  await staffPage.openShowing(staff, 3);
  const readOrder = async (): Promise<string[]> =>
    (await staffPage.readEmails()).filter(email => [zed.email, abe.email].includes(email));
  return { staffPage, zed, abe, readOrder };
}

test("F-36 AC-1: a receptionist's row shows their name, e-mail, role, hotel and status in words", async ({
  page,
  api,
  desk,
  staff,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createNamedReceptionist(api, staff, {
    suffix: 'rec',
    hotelId: hotel.id,
    firstName: FIRST_NAME,
    lastName: LAST_NAME,
  });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 2);

  const row = staffPage.locateRow(member.email);
  await expect(row).toContainText(`${FIRST_NAME} ${LAST_NAME}`);
  await expect(row.getByRole('cell', { name: member.email, exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: ROLE_WORD[AccountRole.Receptionist] })).toBeVisible();
  await expect(row.getByRole('cell', { name: hotel.name, exact: true })).toBeVisible();
  await expect(row.getByRole('cell', { name: STATUS_WORD[AccountStatus.Active] })).toBeVisible();
});

test('F-36 AC-1: a row shows the date the account was added', async ({ page, api, staff }) => {
  const invited = await createInvitedStaff(api, staff, {
    role: AccountRole.Admin,
    email: buildTokenEmail(staff.word, 'new'),
  });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 2);

  // never signed in, so the only date in the row is the day it was added
  await expect(
    staffPage
      .locateRow(invited.email)
      .getByRole('cell', { name: formatListedDate(invited.createdAt, LISTED_LOCALE), exact: true })
  ).toHaveCount(1);
});

test('F-36 AC-1: a row shows the date of the last sign-in, and «—» before the first one', async ({
  page,
  api,
  desk,
  staff,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createNamedReceptionist(api, staff, {
    suffix: 'rec',
    hotelId: hotel.id,
    firstName: FIRST_NAME,
    lastName: LAST_NAME,
  });
  const invited = await createInvitedStaff(api, staff, {
    role: AccountRole.Admin,
    email: buildTokenEmail(staff.word, 'never'),
  });
  expect(member.lastSignInAt).not.toBeNull();
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 3);

  const day = formatListedDate(member.lastSignInAt ?? '', LISTED_LOCALE);
  const memberDays = staffPage
    .locateRow(member.email)
    .getByRole('cell', { name: day, exact: true });
  const invitedRow = staffPage.locateRow(invited.email);
  // added and last signed in the same day: two cells for the member, one (the day added) for the one never signed in
  await expect(memberDays).toHaveCount(2);
  await expect(invitedRow.getByRole('cell', { name: day, exact: true })).toHaveCount(1);
  await expect(invitedRow.getByRole('cell', { name: STAFF_TEXT.none, exact: true })).toHaveCount(2);
});

test('F-36 AC-1: an invited admin has no name yet, no hotel and the status «Запрошений»', async ({
  page,
  api,
  staff,
}) => {
  const invited = await createInvitedStaff(api, staff, { role: AccountRole.Admin });
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await staffPage.showOnly(invited.email, 1);

  const row = staffPage.locateRow(invited.email);
  await expect(row.getByRole('cell', { name: STAFF_TEXT.noName })).toBeVisible();
  await expect(row.getByRole('cell', { name: ROLE_WORD[AccountRole.Admin] })).toBeVisible();
  await expect(row.getByRole('cell', { name: STATUS_WORD[AccountStatus.Invited] })).toBeVisible();
  await expect(row.getByRole('cell', { name: STAFF_TEXT.none, exact: true })).toHaveCount(2);
});

test("F-36 AC-1: the admin's own row is marked «(ви)» and no other row is", async ({
  page,
  api,
  staff,
}) => {
  const other = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'other' });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 2);

  await expect(
    staffPage.locateRow(staff.session.user.email).getByText(STAFF_TEXT.you)
  ).toBeVisible();
  await expect(staffPage.locateRow(other.email).getByText(STAFF_TEXT.you)).toHaveCount(0);
});

test('F-36 AC-1: a page lists as many accounts as domain.pages.staff says, and the next page the rest', async ({
  page,
  api,
  staff,
}) => {
  await createStaffMembers(api, staff, { count: LISTED_PAGE_SIZE });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, LISTED_PAGE_SIZE + 1);

  await expect(staffPage.locateRows()).toHaveCount(LISTED_PAGE_SIZE);
  await expect(staffPage.nextPage).toBeEnabled();
  await staffPage.nextPage.click();
  await expect(staffPage.locateRows()).toHaveCount(1);
});

test('F-36 AC-1: exactly domain.pages.staff accounts fit one page', async ({
  page,
  api,
  staff,
}) => {
  await createStaffMembers(api, staff, { count: LISTED_PAGE_SIZE - 1 });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, LISTED_PAGE_SIZE);

  await expect(staffPage.locateRows()).toHaveCount(LISTED_PAGE_SIZE);
  await expect(staffPage.pager).toHaveCount(0);
});

test('F-36 AC-1: the archive tab lists an archived account that the staff tab does not', async ({
  page,
  api,
  staff,
}) => {
  const archived = await createStaffTarget(api, staff.made, {
    token: staff.word,
    suffix: 'old',
    status: AccountStatus.Archived,
  });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 1);
  await expect(staffPage.locateRow(archived.email)).toHaveCount(0);

  await staffPage.archiveTab.click();

  await expect(staffPage.locateText(buildArchiveCount(1))).toBeVisible();
  const row = staffPage.locateRow(archived.email);
  await expect(row).toBeVisible();
  await expect(row.getByRole('cell', { name: STATUS_WORD[AccountStatus.Archived] })).toBeVisible();
});

test('F-36 AC-1: the archive is searched and has no status filter', async ({
  page,
  api,
  staff,
}) => {
  const [kept, other] = (await createStaffMembers(api, staff, {
    count: 2,
    status: AccountStatus.Archived,
  })) as [TestUser, TestUser];
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await expect(staffPage.statusFilter).toBeVisible();
  await staffPage.archiveTab.click();
  await expect(staffPage.statusFilter).toHaveCount(0);

  await staffPage.search.fill(kept.email);

  await expect(staffPage.locateText(buildArchiveCount(1))).toBeVisible();
  await expect(staffPage.locateRow(kept.email)).toBeVisible();
  await expect(staffPage.locateRow(other.email)).toHaveCount(0);
});

test('F-36 AC-1: the search keeps the accounts whose e-mail has the typed text', async ({
  page,
  api,
  staff,
}) => {
  const found = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'wanted' });
  const hidden = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'other' });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 3);
  await expect(staffPage.locateRow(hidden.email)).toBeVisible();

  await staffPage.showOnly(found.email, 1);

  await expect(staffPage.locateRow(found.email)).toBeVisible();
  await expect(staffPage.locateRow(hidden.email)).toHaveCount(0);
});

test('F-36 AC-1: a search that finds nobody says so, and «Скинути» brings the list back', async ({
  page,
  api,
  staff,
}) => {
  const member = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'm' });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 2);

  await staffPage.showOnly(`${staff.word}-nobody`, 0);
  await expect(staffPage.emptyTitle).toBeVisible();
  await expect(staffPage.locateRows()).toHaveCount(0);

  await staffPage.resetButton.click();

  await expect(staffPage.emptyTitle).toHaveCount(0);
  await expect(staffPage.search).toHaveValue('');
  await staffPage.showOnly(member.email, 1);
  await expect(staffPage.locateRow(member.email)).toBeVisible();
});

for (const status of FILTER_STATUSES) {
  test(`F-36 AC-1: the filter «${STATUS_WORD[status]}» keeps only the accounts with that status`, async ({
    page,
    api,
    staff,
  }) => {
    const active = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'act' });
    const blocked = await createStaffTarget(api, staff.made, {
      token: staff.word,
      suffix: 'blk',
      status: AccountStatus.Blocked,
    });
    const invited = await createInvitedStaff(api, staff, {
      role: AccountRole.Admin,
      email: buildTokenEmail(staff.word, 'inv'),
    });
    const byStatus = {
      [AccountStatus.Active]: active.email,
      [AccountStatus.Blocked]: blocked.email,
      [AccountStatus.Invited]: invited.email,
    };
    const staffPage = new StaffListPage(page);
    await staffPage.openAs(staff);
    await staffPage.search.fill(staff.word);
    await expect(staffPage.locateRow(byStatus[AccountStatus.Blocked])).toBeVisible();

    await staffPage.choose(staffPage.statusFilter, STATUS_WORD[status]);

    await expect(staffPage.locateRow(byStatus[status])).toBeVisible();
    for (const other of FILTER_STATUSES.filter(candidate => candidate !== status))
      await expect(staffPage.locateRow(byStatus[other])).toHaveCount(0);
  });
}

test('F-36 AC-1: the name column sorts the list, and a second press reverses it', async ({
  page,
  api,
  staff,
}) => {
  const { staffPage, zed, abe, readOrder } = await openZedAndAbe({ page, api, staff });

  await expect.poll(readOrder).toEqual([abe.email, zed.email]);
  await expect(staffPage.locateColumn(STAFF_TEXT.nameColumn)).toHaveAttribute(
    'aria-sort',
    'ascending'
  );

  await staffPage.locateColumn(STAFF_TEXT.nameColumn).getByRole('button').click();

  await expect.poll(readOrder).toEqual([zed.email, abe.email]);
  await expect(staffPage.locateColumn(STAFF_TEXT.nameColumn)).toHaveAttribute(
    'aria-sort',
    'descending'
  );
});

test('F-36 AC-1: the date added column sorts the list, oldest first and then newest first', async ({
  page,
  api,
  staff,
}) => {
  // Zed is added first, yet Abe comes first by name: the two orders differ
  const { staffPage, zed, abe, readOrder } = await openZedAndAbe({ page, api, staff });
  const press = staffPage.locateColumn(STAFF_TEXT.addedColumn).getByRole('button');

  await press.click();
  await expect.poll(readOrder).toEqual([zed.email, abe.email]);

  await press.click();
  await expect.poll(readOrder).toEqual([abe.email, zed.email]);
});

test('F-36 AC-1: the last sign-in column sorts by the last sign-in, not by the date added', async ({
  page,
  api,
  desk,
  staff,
}) => {
  const hotel = await createHotel(api, desk);
  const named = { hotelId: hotel.id, firstName: FIRST_NAME, lastName: LAST_NAME };
  const passwordOfAdded = generateStrongPassword();
  // added first, signed in first ...
  const addedFirst = await createNamedReceptionist(api, staff, {
    ...named,
    suffix: 'a',
    password: passwordOfAdded,
  });
  const addedSecond = await createNamedReceptionist(api, staff, { ...named, suffix: 'b' });
  // ... and then signed in again after the account added second: the two orders now differ
  await signIn(api, addedFirst.email, passwordOfAdded);
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, 3);
  const readOrder = async (): Promise<string[]> =>
    (await staffPage.readEmails()).filter(email =>
      [addedFirst.email, addedSecond.email].includes(email)
    );
  const column = staffPage.locateColumn(STAFF_TEXT.lastSignInColumn);

  await column.getByRole('button').click();
  await expect(column).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(readOrder).toEqual([addedSecond.email, addedFirst.email]);

  await column.getByRole('button').click();
  await expect(column).toHaveAttribute('aria-sort', 'descending');
  await expect.poll(readOrder).toEqual([addedFirst.email, addedSecond.email]);
});

test('F-36 AC-1: while the list loads the page shows a loading state and no row', async ({
  page,
  api,
  staff,
}) => {
  const member = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'm' });
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await staffPage.showOnly(staff.word, 2);
  const release = await staffPage.holdNextListRequest();

  await staffPage.search.fill(member.email);
  await expect(staffPage.loading).toBeVisible();
  await expect(staffPage.locateRows()).toHaveCount(0);

  release();
  await expect(staffPage.locateRow(member.email)).toBeVisible();
  await expect(staffPage.loading).toBeHidden();
  await expect(staffPage.locateText(buildStaffCount(1))).toBeVisible();
});

test('F-36 AC-1: a failed read shows a message and «Повторити», which asks again', async ({
  page,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  await staffPage.failNextListRequest();
  await staffPage.openAs(staff);

  await expect(staffPage.errorState).toBeVisible();
  await expect(staffPage.locateRows()).toHaveCount(0);

  await staffPage.retry.click();

  await expect(staffPage.locateRows().first()).toBeVisible();
  await expect(staffPage.errorState).toBeHidden();
});
