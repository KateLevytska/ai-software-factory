import { mergeTests, type APIRequestContext } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import { AccountStatus, type TestUser } from '../support/accounts.ts';
import { recordApiRequests } from '../support/network.ts';
import { createStaffMembers, type StaffRoom } from '../support/staff-cast.ts';
import { readAccountStatus, StaffAction, STATUS_CHANGES } from '../support/staff-status.ts';
import {
  ACTION_WORDS,
  buildArchiveCount,
  buildChosenCount,
  buildSelectedCount,
  buildStaffCount,
  STAFF_TEXT,
  STATUS_WORD,
} from '../support/staff-texts.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, staffRoom);
const MANY = 2;

type Change = (typeof STATUS_CHANGES)[number];
const SHOWN_CHANGES = STATUS_CHANGES.filter(change => change.to !== AccountStatus.Archived);
const BLOCK = STATUS_CHANGES[0] as Change;
const UNBLOCK = STATUS_CHANGES[1] as Change;
const ARCHIVE = STATUS_CHANGES[2] as Change;

/** Accounts in the status the action starts from, the browser signed in as the room's admin and the list showing them. */
async function openWithTargets(
  visit: { page: StaffListPage; api: APIRequestContext; staff: StaffRoom },
  change: { from: AccountStatus },
  count: number
): Promise<TestUser[]> {
  const targets = await createStaffMembers(visit.api, visit.staff, {
    count,
    status: change.from,
  });
  await visit.page.openShowing(visit.staff, count + 1);
  return targets;
}

for (const change of STATUS_CHANGES) {
  test(`F-36 AC-3: ${change.action} asks first and changes nothing until it is confirmed @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const staffPage = new StaffListPage(page);
    const [target] = await openWithTargets({ page: staffPage, api, staff }, change, 1);
    const user = target as TestUser;
    const requests = recordApiRequests(page);

    const question = await staffPage.ask(change.action, [user.email]);

    await expect(question).toBeVisible();
    await expect(
      staffPage.locateRow(user.email).getByRole('cell', { name: STATUS_WORD[change.from] })
    ).toBeVisible();
    expect(requests.filter(request => request.method === 'POST')).toEqual([]);
    await expect.poll(() => readAccountStatus(api, staff.token, user)).toBe(change.from);
  });
}

for (const change of SHOWN_CHANGES) {
  test(`F-36 AC-3: confirmed, ${change.action} of one account changes its status and clears the selection @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const staffPage = new StaffListPage(page);
    const [target] = await openWithTargets({ page: staffPage, api, staff }, change, 1);
    const user = target as TestUser;
    await staffPage.ask(change.action, [user.email]);

    await staffPage.confirm(change.action);

    await expect(
      staffPage.locateRow(user.email).getByRole('cell', { name: STATUS_WORD[change.to] })
    ).toBeVisible();
    await expect(staffPage.selectionCount).toHaveCount(0);
    await expect.poll(() => readAccountStatus(api, staff.token, user)).toBe(change.to);
  });

  test(`F-36 AC-3: confirmed, ${change.action} of many accounts changes every one of them @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const staffPage = new StaffListPage(page);
    const targets = await openWithTargets({ page: staffPage, api, staff }, change, MANY);
    const emails = targets.map(target => target.email);
    const question = await staffPage.ask(change.action, emails);
    await expect(question).toContainText(buildChosenCount(MANY));

    await staffPage.confirm(change.action);

    for (const email of emails)
      await expect(
        staffPage.locateRow(email).getByRole('cell', { name: STATUS_WORD[change.to] })
      ).toBeVisible();
    const statuses = await Promise.all(
      targets.map(target => readAccountStatus(api, staff.token, target))
    );
    expect(statuses).toEqual([change.to, change.to]);
  });
}

test('F-36 AC-3: the question before an unblock says the account can sign in again @BKG-STAFF-001', async ({
  page,
  api,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  const [target] = await openWithTargets({ page: staffPage, api, staff }, UNBLOCK, 1);

  const question = await staffPage.ask(StaffAction.Unblock, [(target as TestUser).email]);

  await expect(
    staffPage.locateQuestion(ACTION_WORDS[StaffAction.Unblock].oneQuestion)
  ).toBeVisible();
  await expect(question).toContainText('зможе знову увійти');
});

test('F-36 AC-3: a confirmed block announces how many accounts were blocked @BKG-STAFF-001', async ({
  page,
  api,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  const targets = await openWithTargets({ page: staffPage, api, staff }, BLOCK, MANY);
  await staffPage.ask(
    StaffAction.Block,
    targets.map(target => target.email)
  );

  await staffPage.confirm(StaffAction.Block);

  await expect(staffPage.locateDone(ACTION_WORDS[StaffAction.Block].done ?? '')).toContainText(
    `Заблоковано акаунтів: ${MANY}`
  );
});

test('F-36 AC-3: a confirmed archive leaves the account only in the archive @BKG-STAFF-001', async ({
  page,
  api,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  const [target] = await openWithTargets({ page: staffPage, api, staff }, ARCHIVE, 1);
  const user = target as TestUser;
  await staffPage.ask(StaffAction.Archive, [user.email]);

  await staffPage.confirm(StaffAction.Archive);

  await expect(staffPage.locateDone(ACTION_WORDS[StaffAction.Archive].done ?? '')).toBeVisible();
  await expect(staffPage.locateText(buildStaffCount(1))).toBeVisible();
  await expect(staffPage.locateRow(user.email)).toHaveCount(0);
  await staffPage.archiveTab.click();
  await expect(staffPage.locateText(buildArchiveCount(1))).toBeVisible();
  await expect(
    staffPage.locateRow(user.email).getByRole('cell', { name: STATUS_WORD[AccountStatus.Archived] })
  ).toBeVisible();
});

test('F-36 AC-3: the archive offers no selection and no action', async ({ page, api, staff }) => {
  const [archived] = (await createStaffMembers(api, staff, {
    count: 1,
    status: AccountStatus.Archived,
  })) as [TestUser];
  const staffPage = new StaffListPage(page);
  await staffPage.openAs(staff);
  await staffPage.search.fill(archived.email);
  await expect(staffPage.locateCheckbox(staff.session.user.email)).toHaveCount(0);

  await staffPage.archiveTab.click();

  await expect(staffPage.locateRow(archived.email)).toBeVisible();
  await expect(staffPage.table.getByRole('checkbox')).toHaveCount(0);
  for (const action of Object.values(StaffAction))
    await expect(staffPage.locateAction(action)).toHaveCount(0);
  await expect(staffPage.selectionCount).toHaveCount(0);
});

const CLOSINGS = [
  {
    name: 'the «Скасувати» button',
    close: async (staffPage: StaffListPage): Promise<void> =>
      staffPage
        .locateQuestion(ACTION_WORDS[StaffAction.Block].anyQuestion)
        .getByRole('button', { name: STAFF_TEXT.cancel, exact: true })
        .click(),
  },
  {
    name: 'the × of the dialog',
    close: async (staffPage: StaffListPage): Promise<void> =>
      staffPage
        .locateQuestion(ACTION_WORDS[StaffAction.Block].anyQuestion)
        .getByRole('button', { name: STAFF_TEXT.close })
        .click(),
  },
  {
    name: 'Escape',
    close: async (staffPage: StaffListPage): Promise<void> => staffPage.closeDialogWithEscape(),
  },
  {
    name: 'a click outside the dialog',
    close: async (staffPage: StaffListPage): Promise<void> =>
      staffPage.closeDialogByClickingOutside(),
  },
];

for (const row of CLOSINGS) {
  test(`F-36 AC-3: closing the question with ${row.name} changes nothing @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const staffPage = new StaffListPage(page);
    const [target] = await openWithTargets({ page: staffPage, api, staff }, BLOCK, 1);
    const user = target as TestUser;
    const requests = recordApiRequests(page);
    const question = await staffPage.ask(StaffAction.Block, [user.email]);

    await row.close(staffPage);

    await expect(question).toBeHidden();
    await expect(
      staffPage.locateRow(user.email).getByRole('cell', { name: STATUS_WORD[AccountStatus.Active] })
    ).toBeVisible();
    expect(requests.filter(request => request.method === 'POST')).toEqual([]);
    await expect.poll(() => readAccountStatus(api, staff.token, user)).toBe(AccountStatus.Active);
  });
}

test('F-36 AC-3: the selection bar counts the chosen rows of the list', async ({
  page,
  api,
  staff,
}) => {
  const [first, second] = await createStaffMembers(api, staff, { count: MANY });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, MANY + 1);

  await staffPage.select([(first as TestUser).email, (second as TestUser).email]);

  await expect(staffPage.selectionCount).toHaveText(buildSelectedCount(MANY, MANY + 1));
});

test('F-36 AC-3: «Скасувати вибір» clears the selection and hides its actions', async ({
  page,
  api,
  staff,
}) => {
  const [first] = await createStaffMembers(api, staff, { count: 1 });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, MANY);
  await staffPage.select([(first as TestUser).email]);
  await expect(staffPage.selectionCount).toBeVisible();

  await staffPage.clearSelection.click();

  await expect(staffPage.selectionCount).toHaveCount(0);
  await expect(staffPage.locateCheckbox((first as TestUser).email)).not.toBeChecked();
  await expect(staffPage.locateAction(StaffAction.Block)).toHaveCount(0);
});

test('F-36 AC-3: with active accounts chosen, block and archive are offered and unblock is not', async ({
  page,
  api,
  staff,
}) => {
  const [first] = await createStaffMembers(api, staff, { count: 1 });
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, MANY);

  await staffPage.select([(first as TestUser).email]);

  await expect(staffPage.locateAction(StaffAction.Block)).toBeEnabled();
  await expect(staffPage.locateAction(StaffAction.Archive)).toBeEnabled();
  await expect(staffPage.locateAction(StaffAction.Unblock)).toBeDisabled();
});

test('F-36 AC-3: with a blocked account chosen, unblock is offered and block is not', async ({
  page,
  api,
  staff,
}) => {
  const [blocked] = (await createStaffMembers(api, staff, {
    count: 1,
    status: AccountStatus.Blocked,
  })) as [TestUser];
  const staffPage = new StaffListPage(page);
  await staffPage.openShowing(staff, MANY);

  await staffPage.select([blocked.email]);

  await expect(staffPage.locateAction(StaffAction.Unblock)).toBeEnabled();
  await expect(staffPage.locateAction(StaffAction.Block)).toBeDisabled();
});

test('F-36 AC-3: confirmed, archive of many accounts moves every one of them to the archive @BKG-STAFF-001', async ({
  page,
  api,
  staff,
}) => {
  const staffPage = new StaffListPage(page);
  const targets = await openWithTargets({ page: staffPage, api, staff }, ARCHIVE, MANY);
  const emails = targets.map(target => target.email);
  const question = await staffPage.ask(StaffAction.Archive, emails);
  await expect(question).toContainText(buildChosenCount(MANY));

  await staffPage.confirm(StaffAction.Archive);

  await expect(staffPage.locateText(buildStaffCount(1))).toBeVisible();
  for (const email of emails) await expect(staffPage.locateRow(email)).toHaveCount(0);
  await staffPage.archiveTab.click();
  await expect(staffPage.locateText(buildArchiveCount(MANY))).toBeVisible();
  const statuses = await Promise.all(
    targets.map(target => readAccountStatus(api, staff.token, target))
  );
  expect(statuses).toEqual([ARCHIVE.to, ARCHIVE.to]);
});
