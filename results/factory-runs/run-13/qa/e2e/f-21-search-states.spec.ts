import { expect, test } from '../support/fixtures/hotel-page.ts';
import { createBookableRoom, EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { buildStay, type StayOptions } from '../support/dates.ts';
import { recordApiRequests } from '../support/network.ts';
import {
  FOUND_WORDS,
  HOTEL_PAGE_TEXT,
  OUT_OF_WINDOW_REASON,
  STAY_ORDER_REASON,
} from '../support/hotel-page-texts.ts';
import { NO_ROOM_GUESTS } from '../support/hotel-page.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { HotelPage } from './hotel-page.page.ts';

const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;
const SEARCH_STAY_NIGHTS = 2;
const MIDDLE_START = 10;

type Days = Pick<StayOptions, 'fromToday' | 'nights'>;

const UNSEARCHABLE_STAYS: { label: string; reason: string; days: Days }[] = [
  {
    label: 'a check-in yesterday',
    reason: HOTEL_PAGE_TEXT.pastCheckIn,
    days: { fromToday: -1, nights: SEARCH_STAY_NIGHTS },
  },
  {
    label: 'a check-in one day past the booking window',
    reason: OUT_OF_WINDOW_REASON,
    days: { fromToday: windowDays + 1, nights: SEARCH_STAY_NIGHTS },
  },
  {
    label: `a stay of ${maxNights + 1} nights`,
    reason: OUT_OF_WINDOW_REASON,
    days: { fromToday: MIDDLE_START, nights: maxNights + 1 },
  },
  {
    label: 'a stay of no nights (check-out on the check-in day)',
    reason: STAY_ORDER_REASON,
    days: { fromToday: MIDDLE_START, nights: 0 },
  },
  {
    label: 'a stay that ends before it starts',
    reason: STAY_ORDER_REASON,
    days: { fromToday: MIDDLE_START, nights: -SEARCH_STAY_NIGHTS },
  },
];

for (const row of UNSEARCHABLE_STAYS) {
  test(`F-21 AC-5: ${row.label} shows its reason at the dates @BKG-INV-003`, async ({
    page,
    showcase,
  }) => {
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      ...buildStay({ timeZone: showcase.hotel.timeZone, ...row.days }),
      guests: 2,
    });
    await expect(hotelPage.locateDatesReason()).toHaveText(row.reason);
    await expect(hotelPage.dates).toHaveAttribute('aria-invalid', 'true');
  });

  test(`F-21 AC-5: ${row.label} sends no request for rooms @BKG-INV-003`, async ({
    page,
    showcase,
  }) => {
    const requests = recordApiRequests(page);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      ...buildStay({ timeZone: showcase.hotel.timeZone, ...row.days }),
      guests: 2,
    });
    await expect(hotelPage.locateDatesReason()).toHaveText(row.reason);
    expect(requests.filter(request => request.path.endsWith('/rooms'))).toEqual([]);
  });
}

const ACCEPTED: { label: string; days: Days }[] = [
  { label: 'a check-in today', days: { fromToday: 0, nights: SEARCH_STAY_NIGHTS } },
  {
    label: 'a check-in on the window’s last day',
    days: { fromToday: windowDays, nights: SEARCH_STAY_NIGHTS },
  },
  { label: `a stay of ${maxNights} nights`, days: { fromToday: MIDDLE_START, nights: maxNights } },
];

for (const row of ACCEPTED) {
  test(`F-21 AC-5: ${row.label} is searched and shows its rooms @BKG-INV-003`, async ({
    page,
    showcase,
  }) => {
    const requests = recordApiRequests(page);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(showcase.hotel.id, {
      ...buildStay({ timeZone: showcase.hotel.timeZone, ...row.days }),
      guests: 2,
    });
    await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
    expect(requests.filter(request => request.path.endsWith('/rooms'))).toHaveLength(1);
    await expect(hotelPage.locateDatesReason()).toHaveCount(0);
  });
}

test('F-21 AC-5: the day that is already past in a hotel of the far east is refused there @BKG-INV-004', async ({
  page,
  admin,
  made,
}) => {
  const east = await createBookableRoom(admin, made, { hotel: { timeZone: EASTERN_ZONE } });
  const requests = recordApiRequests(page);
  const hotelPage = new HotelPage(page);
  await hotelPage.open(east.hotel.id, {
    ...buildStay({ timeZone: WESTERN_ZONE, fromToday: 0, nights: SEARCH_STAY_NIGHTS }),
    guests: 1,
  });
  await expect(hotelPage.locateDatesReason()).toHaveText(HOTEL_PAGE_TEXT.pastCheckIn);
  expect(requests.filter(request => request.path.endsWith('/rooms'))).toEqual([]);
});

test('F-21 AC-5: the same day is today in a hotel of the far west and is searched there @BKG-INV-004', async ({
  page,
  admin,
  made,
}) => {
  const west = await createBookableRoom(admin, made, { hotel: { timeZone: WESTERN_ZONE } });
  const hotelPage = new HotelPage(page);
  await hotelPage.open(west.hotel.id, {
    ...buildStay({ timeZone: WESTERN_ZONE, fromToday: 0, nights: SEARCH_STAY_NIGHTS }),
    guests: 1,
  });
  await expect(hotelPage.locateCardNames()).toHaveText([west.room.name]);
  await expect(hotelPage.locateDatesReason()).toHaveCount(0);
});

test('F-21 AC-5: no free room says so and suggests changing the dates', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.open(showcase.hotel.id, { ...showcase.stay, guests: NO_ROOM_GUESTS });
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.noRooms)).toBeVisible();
  await expect(hotelPage.locateText(new RegExp(HOTEL_PAGE_TEXT.changeHint))).toBeVisible();
  await expect(hotelPage.rooms).toHaveCount(0);
});

test('F-21 AC-5: a failed request shows the error and a retry', async ({ page, showcase }) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.openWithRoomsFailing(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.loadFailed)).toBeVisible();
  await expect(hotelPage.rooms).toHaveCount(0);
});

test('F-21 AC-5: after a failed request the search keeps its values', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.openWithRoomsFailing(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await expect(hotelPage.dates).toHaveValue(hotelPage.buildRangeText(showcase.stay));
});

test('F-21 AC-5: the retry asks again and shows the rooms once the request works', async ({
  page,
  showcase,
}) => {
  const hotelPage = new HotelPage(page);
  await hotelPage.openWithRoomsFailing(showcase.hotel.id, { ...showcase.stay, guests: 2 });
  await hotelPage.restoreRooms();
  await hotelPage.locateRetry().click();
  await hotelPage.waitForFound(FOUND_WORDS[3] ?? '');
  await expect(hotelPage.locateHeading(HOTEL_PAGE_TEXT.loadFailed)).toHaveCount(0);
});
