import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import { buildStay } from '../support/dates.ts';
import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { createTestBooking, StoredStatus } from '../support/free-rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { createHotelWithBookings, fetchPopularCard } from '../support/popular.ts';

const RANKING_BALLAST = 6;
const STARS = 4;
const CARD_KEYS = ['city', 'freeRoomsTonight', 'id', 'name', 'stars'];

test('B-13 AC-2: a card has the id, name, city, stars and no photo when the hotel has none @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const { hotel } = await createHotelWithBookings(admin, made, {
    count: RANKING_BALLAST,
    hotel: { city: 'Odesa', stars: STARS },
  });

  const { response, card } = await fetchPopularCard(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(card).toMatchObject({ id: hotel.id, name: hotel.name, city: 'Odesa', stars: STARS });
  expect(card.photo ?? null).toBeNull();
});

test('B-13 AC-2: a card carries the cover photo of the hotel @BKG-HOME-001', async ({
  api,
  admin,
  made,
  createFreePhotoId,
}) => {
  const cover = await createFreePhotoId();
  const second = await createFreePhotoId();
  const { hotel } = await createHotelWithBookings(admin, made, {
    count: RANKING_BALLAST,
    hotel: { photoIds: [cover, second] },
  });

  const { response, card } = await fetchPopularCard(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(hotel.photos.map(photo => photo.id)).toEqual([cover, second]);
  expect(card.photo).toEqual(hotel.photos[0]);
});

test('B-13 AC-1: a card does not tell how many bookings the hotel has @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const { hotel } = await createHotelWithBookings(admin, made, { count: RANKING_BALLAST });

  const { response, card } = await fetchPopularCard(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(
    Object.keys(card)
      .filter(key => key !== 'photo')
      .sort()
  ).toEqual(CARD_KEYS);
});

test('B-13 AC-2: every room without a booking tonight is counted as free @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  const { hotel, roomId } = await createHotelWithBookings(admin, made, { count: RANKING_BALLAST });
  await createRoom(admin, hotel.id);
  await createRoom(admin, hotel.id);
  const tonight = buildStay({ timeZone: hotel.timeZone, fromToday: 0, nights: 1 });
  await createTestBooking(api, roomId, tonight);

  const { response, card } = await fetchPopularCard(api, hotel.id);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(card.freeRoomsTonight).toBe(2);
});

const STATUS_TONIGHT = [
  { status: StoredStatus.Requested, free: 0 },
  { status: StoredStatus.NeedsCall, free: 0 },
  { status: StoredStatus.Confirmed, free: 0 },
  { status: StoredStatus.Cancelled, free: 1 },
  { status: StoredStatus.Rejected, free: 1 },
];
for (const row of STATUS_TONIGHT) {
  test(`B-13 AC-2: a ${row.status} booking tonight leaves ${row.free} room free @BKG-HOME-001`, async ({
    api,
    admin,
    made,
  }) => {
    const { hotel, roomId } = await createHotelWithBookings(admin, made, {
      count: RANKING_BALLAST,
    });
    const tonight = buildStay({ timeZone: hotel.timeZone, fromToday: 0, nights: 1 });
    await createTestBooking(api, roomId, {
      ...tonight,
      status: row.status,
      ...(row.status === StoredStatus.Rejected ? { rejectionReason: 'QA: no room' } : {}),
    });

    const { response, card } = await fetchPopularCard(api, hotel.id);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(card.freeRoomsTonight).toBe(row.free);
  });
}

for (const timeZone of [EASTERN_ZONE, WESTERN_ZONE]) {
  test(`B-13 AC-2: a room booked for tonight in ${timeZone} is not free @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const { hotel, roomId } = await createHotelWithBookings(admin, made, {
      count: RANKING_BALLAST,
      hotel: { timeZone },
    });
    const tonight = buildStay({ timeZone, fromToday: 0, nights: 1 });
    await createTestBooking(api, roomId, tonight);

    const { response, card } = await fetchPopularCard(api, hotel.id);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(card.freeRoomsTonight).toBe(0);
  });

  test(`B-13 AC-2: a room whose stay began yesterday and ends tomorrow in ${timeZone} is not free @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const { hotel, roomId } = await createHotelWithBookings(admin, made, {
      count: RANKING_BALLAST,
      hotel: { timeZone },
    });
    const inProgress = buildStay({ timeZone, fromToday: -1, nights: 2 });
    await createTestBooking(api, roomId, inProgress);

    const { response, card } = await fetchPopularCard(api, hotel.id);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(card.freeRoomsTonight).toBe(0);
  });

  test(`B-13 AC-2: a room whose booking checks out today in ${timeZone} is free @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const { hotel, roomId } = await createHotelWithBookings(admin, made, {
      count: RANKING_BALLAST,
      hotel: { timeZone },
    });
    const leaving = buildStay({ timeZone, fromToday: -2, nights: 2 });
    await createTestBooking(api, roomId, leaving);

    const { response, card } = await fetchPopularCard(api, hotel.id);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(card.freeRoomsTonight).toBe(1);
  });

  test(`B-13 AC-2: a room whose booking starts tomorrow in ${timeZone} is free tonight @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const { hotel, roomId } = await createHotelWithBookings(admin, made, {
      count: RANKING_BALLAST,
      hotel: { timeZone },
    });
    const arriving = buildStay({ timeZone, fromToday: 1, nights: 2 });
    await createTestBooking(api, roomId, arriving);

    const { response, card } = await fetchPopularCard(api, hotel.id);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(card.freeRoomsTonight).toBe(1);
  });
}
