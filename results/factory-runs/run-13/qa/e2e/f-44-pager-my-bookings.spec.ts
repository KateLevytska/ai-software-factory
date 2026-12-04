import { PagerCase } from '../support/pager-cases.ts';
import { expect } from '@playwright/test';
import { test } from '../support/fixtures/customer-journey.ts';
import { createStoredStays } from '../support/booking-list.ts';
import { MyBookingsPage } from './my-bookings.page.ts';

/** The contract's default size of a page of the customer's bookings (`ListSize`). */
const BOOKINGS_PAGE_SIZE = 100;
const FEW_BOOKINGS = 3;

const MY_BOOKINGS_PAGER_ROWS = [
  { total: FEW_BOOKINGS, shown: 'a few bookings', hasPager: false },
  { total: BOOKINGS_PAGE_SIZE, shown: PagerCase.ExactlyOnePage, hasPager: false },
  { total: BOOKINGS_PAGE_SIZE + 1, shown: PagerCase.OneMoreThanPage, hasPager: true },
] as const;

for (const row of MY_BOOKINGS_PAGER_ROWS) {
  test(`F-44 AC-1: my bookings with ${row.shown} ${row.hasPager ? 'shows' : 'has no'} pagination`, async ({
    page,
    api,
    journey,
    customer,
  }) => {
    test.setTimeout(120_000);
    await createStoredStays(api, { stayRoom: journey.hotel, customerId: customer.id }, row.total);
    const bookings = new MyBookingsPage(page);
    await bookings.open();

    await expect(bookings.cards).toHaveCount(Math.min(row.total, BOOKINGS_PAGE_SIZE));
    await expect(bookings.pager).toHaveCount(row.hasPager ? 1 : 0);
  });
}
