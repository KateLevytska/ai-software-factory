// Verifies T-02 (stay search page), T-03 (room offers data service) and T-04
// (offer list with filters) through the browser, against the running frontend
// and backend sandboxes.
import { expect, test } from '../support/fixtures.ts';
import { buildStay } from '../support/dates.ts';
import { StaySearchPage } from './stay-search.page.ts';

test('T-02 AC-1: guests choose check-in, check-out and party size', async ({ page }) => {
  const search = new StaySearchPage(page);
  await search.open();

  await expect(search.checkIn()).toBeVisible();
  await expect(search.checkOut()).toBeVisible();
  await expect(search.guests()).toBeVisible();
  await expect(search.search()).toBeEnabled();
});

test('T-02 AC-2: an invalid stay is explained and never searched @BKG-INV-003', async ({
  page,
}) => {
  const search = new StaySearchPage(page);
  const offerRequests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('/room-offers')) offerRequests.push(request.url());
  });
  await search.open();
  const { checkIn } = buildStay({ fromToday: 20, nights: 1 });

  await search.searchStay({ checkIn, checkOut: checkIn }, 2);

  await expect(page.getByText('Choose at least one night.')).toBeVisible();
  expect(offerRequests).toEqual([]);
});

test('T-03 AC-1: offers are requested only for a valid stay', async ({ page }) => {
  const search = new StaySearchPage(page);
  await search.open();
  const dates = buildStay({ fromToday: 60, nights: 2 });

  const request = page.waitForRequest(sent => sent.url().includes('/room-offers'));
  await search.searchStay(dates, 2);
  const url = new URL((await request).url());

  expect({
    checkIn: url.searchParams.get('checkIn'),
    checkOut: url.searchParams.get('checkOut'),
    guests: url.searchParams.get('guests'),
  }).toEqual({ ...dates, guests: '2' });
});

test('T-04 AC-1: each offer shows the price per night and for the stay @BKG-INV-001', async ({
  page,
  freeRoom,
}) => {
  const search = new StaySearchPage(page);
  await search.open();

  await search.searchStay(buildStay({ fromToday: 300, nights: 3 }), 2);

  await expect(page.getByText(freeRoom.roomType)).toBeVisible();
  await expect(page.getByText('€120.00 per night · €360.00 for 3 nights').first()).toBeVisible();
});

test('T-04 AC-2: an empty result says so and suggests other dates', async ({ page }) => {
  const search = new StaySearchPage(page);
  await search.open();

  // No room in the sandboxes takes six guests.
  await search.searchStay(buildStay({ fromToday: 90, nights: 1 }), 6);

  await expect(page.getByText('Nothing free for these dates. Try other dates.')).toBeVisible();
});
