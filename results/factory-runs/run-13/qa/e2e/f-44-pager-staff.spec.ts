import { PagerCase } from '../support/pager-cases.ts';
import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { test as staffRoom } from '../support/fixtures/staff.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createStaffMembers } from '../support/staff-cast.ts';
import { StaffListPage } from './staff.page.ts';

const test = mergeTests(browser, hotels, staffRoom);

const STAFF_PAGER_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.staff;

/** The test's own admin is listed too, so `members` receptionists make `members + 1` accounts. */
const STAFF_PAGER_ROWS = [
  { members: 1, shown: 'two accounts', hasPager: false },
  { members: STAFF_PAGER_PAGE_SIZE - 1, shown: PagerCase.ExactlyOnePage, hasPager: false },
  { members: STAFF_PAGER_PAGE_SIZE, shown: PagerCase.OneMoreThanPage, hasPager: true },
] as const;

for (const row of STAFF_PAGER_ROWS) {
  test(`F-44 AC-1: the staff table with ${row.shown} ${row.hasPager ? 'shows' : 'has no'} pagination`, async ({
    page,
    api,
    staff,
  }) => {
    await createStaffMembers(api, staff, { count: row.members });
    const staffPage = new StaffListPage(page);
    await staffPage.openShowing(staff, row.members + 1);

    await expect(staffPage.locateRows()).toHaveCount(
      Math.min(row.members + 1, STAFF_PAGER_PAGE_SIZE)
    );
    await expect(staffPage.pager).toHaveCount(row.hasPager ? 1 : 0);
    if (row.hasPager) await expect(staffPage.nextPage).toBeEnabled();
  });
}
