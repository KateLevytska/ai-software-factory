import { expect, test } from '../support/fixtures/hotel-page.ts';
import { addDays } from '../support/dates.ts';
import { createTestBooking, StoredStatus } from '../support/free-rooms.ts';
import { SHOWCASE_NIGHTS, type Showcase } from '../support/hotel-page.ts';
import {
  FOUND_WORDS,
  GUESTS_INVALID_REASON,
  HOTEL_PAGE_TEXT,
} from '../support/hotel-page-texts.ts';
import { recordApiRequests } from '../support/network.ts';
import { RoomCategory } from '../support/hotels.ts';
import { HotelPage } from './hotel-page.page.ts';

const CAPACITY_OF_SUITE = 4;
const CAPACITY_OF_DOUBLE = 2;

type Pick = (showcase: Showcase) => string[];
const names = {
  suite: (showcase: Showcase): string => showcase.suite.room.name,
  alpha: (showcase: Showcase): string => showcase.doubleAlpha.room.name,
  beta: (showcase: Showcase): string => showcase.doubleBeta.room.name,
};
const ALL: Pick = showcase => [names.suite(showcase), names.alpha(showcase), names.beta(showcase)];

const CAPACITY_ROWS: { guests: number; shown: Pick }[] = [
  { guests: CAPACITY_OF_DOUBLE, shown: ALL },
  { guests: CAPACITY_OF_SUITE, shown: showcase => [names.suite(showcase)] },
];

for (const row of CAPACITY_ROWS) {
  test(`F-21 AC-3: for ${row.guests} guests only the rooms that hold them are offered @BKG-INV-002`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: row.guests });
    await expect(hotelPage.locateCardNames()).toHaveText(row.shown(showcase));
  });
}

test('F-21 AC-3: one guest above the largest room offers no room @BKG-INV-002', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: CAPACITY_OF_SUITE + 1 });
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.noRooms)).toBeVisible();
  await expect(hotelPage.rooms).toHaveCount(0);
});

test('F-21 AC-3: zero guests in the address are refused at the guests field and no room is asked for @BKG-INV-002', async ({
  page,
  showcase,
}) => {
  const requests = recordApiRequests(page);
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 0 });
  await expect(hotelPage.locateGuestsReason()).toHaveText(GUESTS_INVALID_REASON);
  expect(requests.filter(request => request.path.endsWith('/rooms'))).toEqual([]);
});

const CATEGORY_ROWS: { category: RoomCategory; shown: Pick }[] = [
  {
    category: RoomCategory.Double,
    shown: showcase => [names.alpha(showcase), names.beta(showcase)],
  },
  { category: RoomCategory.Suite, shown: showcase => [names.suite(showcase)] },
];

for (const row of CATEGORY_ROWS) {
  test(`F-21 AC-3: the category ${row.category} offers only rooms of that category @BKG-RES-001`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      ...showcase.stay,
      guests: CAPACITY_OF_DOUBLE,
      category: row.category,
    });
    await expect(hotelPage.locateCardNames()).toHaveText(row.shown(showcase));
  });
}

const ROOMS_ROWS: { bucket: string; shown: Pick }[] = [
  { bucket: '1', shown: showcase => [names.alpha(showcase), names.beta(showcase)] },
  { bucket: '3+', shown: showcase => [names.suite(showcase)] },
];

for (const row of ROOMS_ROWS) {
  test(`F-21 AC-3: the rooms bucket ${row.bucket} offers only rooms of that size @BKG-RES-001`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      ...showcase.stay,
      guests: CAPACITY_OF_DOUBLE,
      rooms: row.bucket,
    });
    await expect(hotelPage.locateCardNames()).toHaveText(row.shown(showcase));
  });
}

test('F-21 AC-3: the bucket 2 offers no room when no room has exactly two @BKG-RES-001', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: 1, rooms: '2' });
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.noRooms)).toBeVisible();
});

const ONE_DAY_SHIFT = 1;

/** Searches of stays against a booked room [checkIn, checkOut): what the page must offer. */
const BOOKING_ROWS: { label: string; from: number; shown: Pick }[] = [
  {
    label: 'a stay that overlaps the booked stay by one night hides the booked room',
    from: ONE_DAY_SHIFT,
    shown: showcase => [names.suite(showcase), names.beta(showcase)],
  },
  {
    label: 'a stay that starts on the check-out day of the booked stay offers the room',
    from: SHOWCASE_NIGHTS,
    shown: ALL,
  },
  {
    label: 'a stay that ends on the check-in day of the booked stay offers the room',
    from: -SHOWCASE_NIGHTS,
    shown: ALL,
  },
];

for (const row of BOOKING_ROWS) {
  test(`F-21 AC-3: ${row.label} @BKG-INV-001`, async ({ page, api, showcase }) => {
    await createTestBooking(api, showcase.doubleAlpha.room.id, {
      ...showcase.stay,
      status: StoredStatus.Confirmed,
    });
    const checkIn = addDays(showcase.stay.checkIn, row.from);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      checkIn,
      checkOut: addDays(checkIn, SHOWCASE_NIGHTS),
      guests: CAPACITY_OF_DOUBLE,
    });
    await expect(hotelPage.locateCardNames()).toHaveText(row.shown(showcase));
  });
}

test('F-21 AC-3: a cancelled booking does not hide its room @BKG-INV-001', async ({
  page,
  api,
  showcase,
}) => {
  await createTestBooking(api, showcase.doubleAlpha.room.id, {
    ...showcase.stay,
    status: StoredStatus.Cancelled,
  });
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: CAPACITY_OF_DOUBLE });
  await expect(hotelPage.locateCardNames()).toHaveText(ALL(showcase));
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
});
