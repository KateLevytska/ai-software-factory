import { PagerCase } from '../support/pager-cases.ts';
import { expect } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { createCityHotels } from '../support/hotels-list.ts';
import { buildFoundPattern, ListParam } from '../support/hotels-list-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { PAGE_NAMES } from '../support/tables-texts.ts';

const LIST_PAGER_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.hotels;
const FEW_HOTELS = 5;

const LIST_PAGER_ROWS = [
  { total: FEW_HOTELS, shown: 'fewer hotels than a page', hasPager: false },
  { total: LIST_PAGER_PAGE_SIZE, shown: PagerCase.ExactlyOnePage, hasPager: false },
  { total: LIST_PAGER_PAGE_SIZE + 1, shown: PagerCase.OneMoreThanPage, hasPager: true },
] as const;

for (const row of LIST_PAGER_ROWS) {
  test(`F-44 AC-1: the public hotels list with ${row.shown} ${row.hasPager ? 'shows' : 'has no'} pagination`, async ({
    page,
    admin,
    made,
  }) => {
    const { city } = await createCityHotels(admin, made, row.total);
    const list = new HotelsPage(page);
    await list.open({ [ListParam.City]: city });

    await expect(list.found).toHaveText(buildFoundPattern(row.total, 'готелів'));
    await expect(list.cards).toHaveCount(Math.min(row.total, LIST_PAGER_PAGE_SIZE));
    await expect(list.pager).toHaveCount(row.hasPager ? 1 : 0);
    if (row.hasPager)
      await expect(list.pager.getByRole('button', { name: PAGE_NAMES.second })).toBeVisible();
  });
}
