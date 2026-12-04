import { PagerCase } from '../support/pager-cases.ts';
import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { createNumberedHotels } from '../support/admin-hotels.ts';
import { buildHotelsCount } from '../support/admin-hotels-texts.ts';
import { buildHotelPrefix } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';

const test = mergeTests(browser, hotels);

const ADMIN_PAGER_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.hotels;

const ADMIN_PAGER_ROWS = [
  { total: 1, shown: 'one hotel', hasPager: false },
  { total: ADMIN_PAGER_PAGE_SIZE, shown: PagerCase.ExactlyOnePage, hasPager: false },
  { total: ADMIN_PAGER_PAGE_SIZE + 1, shown: PagerCase.OneMoreThanPage, hasPager: true },
] as const;

for (const row of ADMIN_PAGER_ROWS) {
  test(`F-44 AC-1: the admin hotels list with ${row.shown} ${row.hasPager ? 'shows' : 'has no'} pagination`, async ({
    page,
    api,
    made,
    desk,
  }) => {
    const prefix = buildHotelPrefix();
    await createNumberedHotels({ api, desk }, prefix, row.total);
    const admin = new AdminHotelsPage(page);
    await admin.openAsAdminShowing({ api, made }, prefix);

    await expect(admin.locateCount(buildHotelsCount(row.total))).toBeVisible();
    await expect(admin.rows).toHaveCount(Math.min(row.total, ADMIN_PAGER_PAGE_SIZE));
    await expect(admin.pager).toHaveCount(row.hasPager ? 1 : 0);
    if (row.hasPager) await expect(admin.nextPage).toBeEnabled();
  });
}
