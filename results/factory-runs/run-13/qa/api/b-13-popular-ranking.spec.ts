import { PRODUCT_CONFIG } from '../support/product.ts';
import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { buildHotelPrefix, type AdminHotel } from '../support/hotels.ts';
import { buildInstantDaysAgo } from '../support/dates.ts';
import {
  createHotelWithBookings,
  pickOwnIds,
  renameHotel,
  fetchPopularList,
  sendPopularHotels,
  type BookingsOfHotel,
} from '../support/popular.ts';
import { HttpStatus } from '../support/http.ts';

const MORE_BOOKINGS = 4;
const FEWER_BOOKINGS = 2;
const TIED_BOOKINGS = 3;
const OLD_DAYS = 31;
const RECENT_DAYS = 29;
const DEFAULT_LIMIT_HOTELS = PRODUCT_CONFIG.domain.pages.popularHotels + 1;

test('B-13 AC-1: the hotel with more bookings comes first @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const prefix = buildHotelPrefix();
  const fewer = await createHotelWithBookings(admin, made, {
    count: FEWER_BOOKINGS,
    hotel: { name: `${prefix} A` },
  });
  const more = await createHotelWithBookings(admin, made, {
    count: MORE_BOOKINGS,
    hotel: { name: `${prefix} Z` },
  });

  const { response, list } = await fetchPopularList(api);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(pickOwnIds(list, [fewer.hotel.id, more.hotel.id])).toEqual([
    more.hotel.id,
    fewer.hotel.id,
  ]);
});

test('B-13 AC-1: hotels with the same bookings are ordered by name @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const prefix = buildHotelPrefix();
  const one = await createHotelWithBookings(admin, made, {
    count: TIED_BOOKINGS,
    hotel: { name: `${prefix} B` },
  });
  const other = await createHotelWithBookings(admin, made, {
    count: TIED_BOOKINGS,
    hotel: { name: `${prefix} B` },
  });
  // The hotel with the greater id gets the name that sorts first: the name order is the opposite of the id order.
  const [lesser, greater] = [one.hotel, other.hotel].sort((left, right) =>
    left.id.localeCompare(right.id)
  );
  await renameHotel(admin, greater as AdminHotel, `${prefix} A`);

  const { response, list } = await fetchPopularList(api);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(pickOwnIds(list, [lesser?.id ?? '', greater?.id ?? ''])).toEqual([
    greater?.id,
    lesser?.id,
  ]);
});

test('B-13 AC-1: hotels with the same bookings and name are ordered by id @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const name = `${buildHotelPrefix()} Same`;
  const one = await createHotelWithBookings(admin, made, {
    count: TIED_BOOKINGS,
    hotel: { name },
  });
  const other = await createHotelWithBookings(admin, made, {
    count: TIED_BOOKINGS,
    hotel: { name },
  });

  const { response, list } = await fetchPopularList(api);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(pickOwnIds(list, [one.hotel.id, other.hotel.id])).toEqual(
    [one.hotel.id, other.hotel.id].sort()
  );
});

test('B-13 AC-1: bookings made more than 30 days ago do not count @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const prefix = buildHotelPrefix();
  const old = await createHotelWithBookings(admin, made, {
    count: MORE_BOOKINGS,
    createdAt: buildInstantDaysAgo(OLD_DAYS),
    hotel: { name: `${prefix} A` },
  });
  const recent = await createHotelWithBookings(admin, made, {
    count: FEWER_BOOKINGS,
    hotel: { name: `${prefix} Z` },
  });

  const { response, list } = await fetchPopularList(api);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(pickOwnIds(list, [old.hotel.id, recent.hotel.id])[0]).toBe(recent.hotel.id);
});

const NOT_COUNTED = [StoredStatus.Cancelled, StoredStatus.Rejected];
for (const status of NOT_COUNTED) {
  test(`B-13 AC-1: ${status} bookings do not count @BKG-HOME-001`, async ({ api, admin, made }) => {
    const prefix = buildHotelPrefix();
    const refused: BookingsOfHotel = {
      count: MORE_BOOKINGS,
      status,
      hotel: { name: `${prefix} A` },
    };
    const refusedHotel = await createHotelWithBookings(admin, made, refused);
    const counted = await createHotelWithBookings(admin, made, {
      count: FEWER_BOOKINGS,
      hotel: { name: `${prefix} Z` },
    });

    const { response, list } = await fetchPopularList(api);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(pickOwnIds(list, [refusedHotel.hotel.id, counted.hotel.id])[0]).toBe(counted.hotel.id);
  });
}

const COMPLETED_STAYS_FROM_TODAY = -40;
const COMPLETED_BOOKED_DAYS_AGO = 10;
const COUNTED: { label: string; build: () => Partial<BookingsOfHotel> }[] = [
  { label: 'REQUESTED', build: () => ({ status: StoredStatus.Requested }) },
  { label: 'NEEDS_CALL', build: () => ({ status: StoredStatus.NeedsCall }) },
  { label: 'CONFIRMED', build: () => ({ status: StoredStatus.Confirmed }) },
  {
    label: 'COMPLETED (stays that are over, booked 10 days ago)',
    build: () => ({
      firstStayFromToday: COMPLETED_STAYS_FROM_TODAY,
      createdAt: buildInstantDaysAgo(COMPLETED_BOOKED_DAYS_AGO),
    }),
  },
  {
    label: 'made 29 days ago',
    build: () => ({ createdAt: buildInstantDaysAgo(RECENT_DAYS) }),
  },
];
for (const row of COUNTED) {
  test(`B-13 AC-1: ${row.label} bookings count @BKG-HOME-001`, async ({ api, admin, made }) => {
    const prefix = buildHotelPrefix();
    const counted = await createHotelWithBookings(admin, made, {
      count: MORE_BOOKINGS,
      ...row.build(),
      hotel: { name: `${prefix} Z` },
    });
    const fewer = await createHotelWithBookings(admin, made, {
      count: FEWER_BOOKINGS,
      hotel: { name: `${prefix} A` },
    });

    const { response, list } = await fetchPopularList(api);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(pickOwnIds(list, [counted.hotel.id, fewer.hotel.id])).toEqual([
      counted.hotel.id,
      fewer.hotel.id,
    ]);
  });
}

test('B-13 AC-1: without a limit at most the configured number of hotels is answered, with no session @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  for (let index = 0; index < DEFAULT_LIMIT_HOTELS; index++)
    await createHotelWithBookings(admin, made, { count: 1 });

  const response = await sendPopularHotels(api);

  expect(response.status()).toBe(HttpStatus.Ok);
  const list = (await response.json()) as { items: unknown[] };
  expect(list.items).toHaveLength(PRODUCT_CONFIG.domain.pages.popularHotels);
});
