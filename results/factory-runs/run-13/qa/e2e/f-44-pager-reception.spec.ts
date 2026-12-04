import { PagerCase } from '../support/pager-cases.ts';
import { expect, test } from '../support/fixtures/reception.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createNamedCustomer, createStaysOnDays } from '../support/desk.ts';
import { RECEPTION_NEAR_DAY } from '../support/reception-data.ts';
import { buildBookingsCount } from '../support/reception-texts.ts';

const DESK_PAGER_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.desk;

/** Days from today of `count` stays, one after another. */
function buildPagerDays(count: number): number[] {
  return Array.from({ length: count }, (_, index) => RECEPTION_NEAR_DAY + index);
}

const COUNTS = [
  { count: 1, shown: 'one booking', hasPager: false },
  { count: DESK_PAGER_PAGE_SIZE, shown: PagerCase.ExactlyOnePage, hasPager: false },
  { count: DESK_PAGER_PAGE_SIZE + 1, shown: PagerCase.OneMoreThanPage, hasPager: true },
] as const;

for (const row of COUNTS) {
  test(`F-44 AC-1: the front desk list with ${row.shown} ${row.hasPager ? 'shows' : 'has no'} pagination`, async ({
    api,
    made,
    frontDesk,
    reception,
  }) => {
    const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
    await createStaysOnDays(api, frontDesk, {
      customerId: customer.id,
      days: buildPagerDays(row.count),
    });
    await reception.open();

    await expect(reception.count).toHaveText(buildBookingsCount(row.count));
    await expect(reception.cards).toHaveCount(Math.min(row.count, DESK_PAGER_PAGE_SIZE));
    await expect(reception.pager).toHaveCount(row.hasPager ? 1 : 0);
    if (row.hasPager) await expect(reception.nextPage).toBeEnabled();
  });
}
