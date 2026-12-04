import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import { AccountStatus } from '../support/accounts.ts';
import { createStaffTarget, readAccountStatus, StaffAction } from '../support/staff-status.ts';
import { STAFF_TEXT, STATUS_WORD } from '../support/staff-texts.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, staffRoom);

const CLOSING_ACTIONS = [StaffAction.Block, StaffAction.Archive];

for (const action of CLOSING_ACTIONS) {
  test(`F-36 AC-4: an admin who ${action}s themselves is told why in words and nothing changes @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const ownEmail = staff.session.user.email;
    const staffPage = new StaffListPage(page);
    await staffPage.openShowing(staff, 1);
    await staffPage.ask(action, [ownEmail]);

    await staffPage.confirm(action);

    const refusal = staffPage.locateRefusal(STAFF_TEXT.selfRefusedTitle);
    await expect(refusal).toBeVisible();
    await expect(refusal).toContainText(STAFF_TEXT.selfRefusedReason);
    await expect(
      staffPage.locateRow(ownEmail).getByRole('cell', { name: STATUS_WORD[AccountStatus.Active] })
    ).toBeVisible();
    await expect
      .poll(() => readAccountStatus(api, staff.token, staff.session.user))
      .toBe(AccountStatus.Active);
  });

  test(`F-36 AC-4: a ${action} of oneself with another account is refused as a whole and the other account stays as it was @BKG-STAFF-001`, async ({
    page,
    api,
    staff,
  }) => {
    const other = await createStaffTarget(api, staff.made, { token: staff.word, suffix: 'other' });
    const staffPage = new StaffListPage(page);
    await staffPage.openShowing(staff, 2);
    await staffPage.ask(action, [staff.session.user.email, other.email]);

    await staffPage.confirm(action);

    await expect(staffPage.locateRefusal(STAFF_TEXT.selfRefusedTitle)).toBeVisible();
    await expect(
      staffPage
        .locateRow(other.email)
        .getByRole('cell', { name: STATUS_WORD[AccountStatus.Active] })
    ).toBeVisible();
    await expect.poll(() => readAccountStatus(api, staff.token, other)).toBe(AccountStatus.Active);
    await expect
      .poll(() => readAccountStatus(api, staff.token, staff.session.user))
      .toBe(AccountStatus.Active);
  });
}
