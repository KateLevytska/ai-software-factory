import { expect, type Page } from '@playwright/test';
import { HotelsPage } from './hotels.page.ts';
import { addDays, readBrowserIsoDayAfter, type Stay } from '../support/dates.ts';
import { test } from '../support/fixtures/hotels-list.ts';
import { buildStayReason, HOTELS_TEXT, ListParam } from '../support/hotels-list-texts.ts';
import { HttpStatus } from '../support/http.ts';
import { isUnder, readEdges } from '../support/layout.ts';
import { HOTELS_LIST_PATH, recordApiRequests, routeHotelsList } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const { windowDays, maxNights, guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;
const SERVER_WORDS = 'the words of the server';
const NEAR_FROM_TODAY = 30;
const SHORT_STAY = 2;
const DAY = 1;
const EDGE_TOLERANCE_PX = 1;

/** A stay counted from today by the browser's own clock, the one the client counts the window by. */
async function buildBrowserStay(page: Page, fromToday: number, nights: number): Promise<Stay> {
  const checkIn = await readBrowserIsoDayAfter(page, fromToday);
  return { checkIn, checkOut: addDays(checkIn, nights) };
}

const REFUSED_SEARCH_STAYS = [
  {
    name: 'starts one day after the booking window',
    reason: buildStayReason(),
    fromToday: windowDays + DAY,
    nights: SHORT_STAY,
  },
  { name: 'starts yesterday', reason: /минулому/, fromToday: -DAY, nights: SHORT_STAY },
  {
    name: `lasts more than ${maxNights} nights`,
    reason: buildStayReason(),
    fromToday: NEAR_FROM_TODAY,
    nights: maxNights + DAY,
  },
] as const;

for (const row of REFUSED_SEARCH_STAYS) {
  test(`F-19 AC-4: a stay that ${row.name} shows its reason at the dates and sends no request @BKG-INV-003`, async ({
    page,
    catalog,
  }) => {
    const stay = await buildBrowserStay(page, row.fromToday, row.nights);
    const requests = recordApiRequests(page);
    const list = new HotelsPage(page);
    await list.open({
      [ListParam.City]: catalog.city,
      [ListParam.CheckIn]: stay.checkIn,
      [ListParam.CheckOut]: stay.checkOut,
    });
    await expect(list.dates).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert').filter({ hasText: row.reason })).toBeVisible();
    expect(requests.filter(request => request.path === HOTELS_LIST_PATH)).toEqual([]);
    await list.open({ [ListParam.City]: catalog.city });
    await expect(list.cards).toHaveCount(catalog.inOrder.length);
    expect(requests.filter(request => request.path === HOTELS_LIST_PATH)).toHaveLength(1);
  });
}

const ACCEPTED_SEARCH_STAYS = [
  {
    name: 'starts on the last day of the booking window',
    fromToday: windowDays,
    nights: SHORT_STAY,
  },
  { name: 'starts today', fromToday: 0, nights: SHORT_STAY },
  { name: `lasts exactly ${maxNights} nights`, fromToday: NEAR_FROM_TODAY, nights: maxNights },
] as const;

for (const row of ACCEPTED_SEARCH_STAYS) {
  test(`F-19 AC-4: a stay that ${row.name} is searched @BKG-INV-003`, async ({ page, catalog }) => {
    const stay = await buildBrowserStay(page, row.fromToday, row.nights);
    const list = new HotelsPage(page);
    await list.open({
      [ListParam.City]: catalog.city,
      [ListParam.CheckIn]: stay.checkIn,
      [ListParam.CheckOut]: stay.checkOut,
    });
    await list.expectCards(catalog.inOrder.map(hotel => hotel.name));
    await expect(list.dates).not.toHaveAttribute('aria-invalid', 'true');
  });
}

async function routeProblemAt(page: Page, field: string): Promise<void> {
  await routeHotelsList(page, async route => {
    await route.fulfill({
      status: HttpStatus.Unprocessable,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        title: 'Unprocessable',
        status: HttpStatus.Unprocessable,
        errors: [{ field, message: SERVER_WORDS }],
      }),
    });
  });
}

test('F-19 AC-4: a 422 of the API at guests is described at the guests field', async ({
  page,
  catalog,
}) => {
  await routeProblemAt(page, 'guests');
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  await expect(list.guests).toHaveAccessibleDescription(new RegExp(`${guestsMin}.*${guestsMax}`));
  await expect(page.getByText(SERVER_WORDS)).toHaveCount(0);
  await expect(list.cards).toHaveCount(0);
});

test('F-19 AC-4: a 422 of the API at priceFrom is shown in the line under the price trigger', async ({
  page,
  catalog,
}) => {
  await routeProblemAt(page, 'priceFrom');
  const list = new HotelsPage(page);
  await list.open({ [ListParam.City]: catalog.city });
  const reason = page.getByRole('alert').filter({ hasText: HOTELS_TEXT.priceReason });
  await expect(reason).toBeVisible();
  const trigger = await readEdges(list.priceTrigger);
  const line = await readEdges(reason);
  expect(isUnder(trigger, line)).toBe(true);
  expect(line.left).toBeGreaterThanOrEqual(trigger.left - EDGE_TOLERANCE_PX);
  expect(line.left).toBeLessThan(trigger.right);
  await expect(page.getByText(SERVER_WORDS)).toHaveCount(0);
  await expect(list.cards).toHaveCount(0);
});
