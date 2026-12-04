// B-11 AC-2 … AC-5: GET /hotels/{hotelId}/rooms — the rooms free for a stay, their prices, the filters
// and what the server refuses. "Today" of the tests is TODAY (2027-03-01) in the hotel's zone.
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import type { RoomOfferPage } from '../../../src/core/offer-schema.ts';
import { readProblem, readProblemFields, testApp, TODAY } from '../../support/app.ts';
import { insertHotel, insertPhoto, insertRoom, openTestDb } from '../../support/db.ts';
import {
  buildTestBooking,
  addDays,
  createCustomerId,
  getFreeRooms,
  makeTestBooking,
  setNow,
} from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;

const { windowDays, maxNights, guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;
const { currency } = PRODUCT_CONFIG.identity;
const STAY = { checkIn: '2027-03-12', checkOut: '2027-03-15', guests: '2' };

/** The ids of the offers a search answers with, in the order given. */
async function searchIds(app: App, hotelId: string, query: Record<string, string>) {
  const response = await getFreeRooms(app, hotelId, query);
  expect(response.statusCode).toBe(200);
  return response.json<RoomOfferPage>().items.map(offer => offer.id);
}

/** A room of the hotel booked in the stay for a customer, in the stored state. */
async function bookRoom(
  app: App,
  room: { id: string },
  booking: { checkIn: string; checkOut: string; status: StoredBookingStatus }
): Promise<void> {
  const { checkIn, checkOut, status } = booking;
  const customerId = await createCustomerId(app);
  const rejection = status === StoredBookingStatus.Rejected ? { rejectionReason: 'Full.' } : {};
  await makeTestBooking(
    app,
    buildTestBooking({ roomId: room.id, customerId, checkIn, checkOut }, { status, ...rejection })
  );
}

/** The date `days` after TODAY, as the hotel's search takes it. */
const findDayAfterToday = (days: number): string => addDays(TODAY, days);

describe('the rooms that are free', () => {
  it('B-11 AC-2: only a room that holds the guests and has no active booking overlapping the stay is offered @BKG-INV-001 @BKG-INV-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const free = await insertRoom(db, hotel.id, { capacity: 2 });
    await insertRoom(db, hotel.id, { capacity: 1 });
    const requested = await insertRoom(db, hotel.id);
    const needsCall = await insertRoom(db, hotel.id);
    const confirmed = await insertRoom(db, hotel.id);
    const other = await insertHotel(db);
    await insertRoom(db, other.id);
    await bookRoom(app, requested, {
      checkIn: '2027-03-14',
      checkOut: '2027-03-16',
      status: StoredBookingStatus.Requested,
    });
    await bookRoom(app, needsCall, {
      checkIn: '2027-03-10',
      checkOut: '2027-03-13',
      status: StoredBookingStatus.NeedsCall,
    });
    await bookRoom(app, confirmed, {
      checkIn: '2027-03-11',
      checkOut: '2027-03-20',
      status: StoredBookingStatus.Confirmed,
    });

    const ids = await searchIds(app, hotel.id, STAY);

    expect(ids).toEqual([free.id]);
  });

  it('B-11 AC-2: a room whose booking ends on the check-in date or starts on the check-out date, and one with a cancelled or a rejected booking, are offered @BKG-INV-001 @BKG-LC-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const before = await insertRoom(db, hotel.id, { price_per_night: '10.00' });
    const after = await insertRoom(db, hotel.id, { price_per_night: '20.00' });
    const cancelled = await insertRoom(db, hotel.id, { price_per_night: '30.00' });
    const rejected = await insertRoom(db, hotel.id, { price_per_night: '40.00' });
    const inside = await insertRoom(db, hotel.id, { price_per_night: '50.00' });
    await bookRoom(app, before, {
      checkIn: '2027-03-09',
      checkOut: '2027-03-12',
      status: StoredBookingStatus.Confirmed,
    });
    await bookRoom(app, after, {
      checkIn: '2027-03-15',
      checkOut: '2027-03-17',
      status: StoredBookingStatus.Requested,
    });
    await bookRoom(app, cancelled, {
      checkIn: STAY.checkIn,
      checkOut: STAY.checkOut,
      status: StoredBookingStatus.Cancelled,
    });
    await bookRoom(app, rejected, {
      checkIn: STAY.checkIn,
      checkOut: STAY.checkOut,
      status: StoredBookingStatus.Rejected,
    });
    await bookRoom(app, inside, {
      checkIn: '2027-03-13',
      checkOut: '2027-03-14',
      status: StoredBookingStatus.Requested,
    });

    const ids = await searchIds(app, hotel.id, STAY);

    expect(ids).toEqual([before.id, after.id, cancelled.id, rejected.id]);
  });

  it('B-11 AC-2: a deleted room is not offered and a deleted hotel is 404 @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const kept = await insertRoom(db, hotel.id);
    const removed = await insertRoom(db, hotel.id);
    await db
      .updateTable('rooms')
      .set({ deleted_at: new Date() })
      .where('id', '=', removed.id)
      .execute();
    const gone = await insertHotel(db, { deleted_at: new Date() });

    expect(await searchIds(app, hotel.id, STAY)).toEqual([kept.id]);
    expect((await getFreeRooms(app, gone.id, STAY)).statusCode).toBe(404);
  });

  it('B-11 AC-2: an unknown or a malformed hotel is 404 @BKG-RES-001', async () => {
    const app = await testApp();

    for (const id of ['00000000-0000-4000-8000-000000000000', 'nothing']) {
      expect((await getFreeRooms(app, id, STAY)).statusCode).toBe(404);
    }
  });
});

describe('the offers and their prices', () => {
  it('B-11 AC-3: the offers are cheapest first, then by name, then by id, each with the price per night and for the stay in the product currency @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const dear = await insertRoom(db, hotel.id, { name: 'A dear', price_per_night: '300.50' });
    const second = await insertRoom(db, hotel.id, { name: 'B same', price_per_night: '120.10' });
    const first = await insertRoom(db, hotel.id, { name: 'A same', price_per_night: '120.10' });
    const cheap = await insertRoom(db, hotel.id, {
      name: 'Z cheap',
      price_per_night: '99.99',
      description: 'Over the garden.',
      features: ['wifi', 'tv'],
    });
    const photo = await insertPhoto(db, { room_id: cheap.id, position: 0 });

    const response = await getFreeRooms(app, hotel.id, STAY);

    const page = response.json<RoomOfferPage>();
    expect(page.items.map(offer => offer.id)).toEqual([cheap.id, first.id, second.id, dear.id]);
    expect(page).toMatchObject({ total: 4, page: 0, size: 100 });
    expect(page.items[0]).toMatchObject({
      name: 'Z cheap',
      category: 'DOUBLE',
      description: 'Over the garden.',
      roomsCount: 1,
      capacity: 2,
      area: 24.5,
      features: ['wifi', 'tv'],
      nights: 3,
      pricePerNight: { amount: 99.99, currency },
      total: { amount: 299.97, currency },
    });
    expect(page.items[0]?.photos.map(item => item.id)).toEqual([photo.id]);
    expect(page.items[1]).toMatchObject({ photos: [], total: { amount: 360.3, currency } });
    expect(page.items[3]?.total).toEqual({ amount: 901.5, currency });
  });

  it('B-11 AC-3: one night costs the price of a night and the longest stay the price of every night, with no rounding @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    await insertRoom(db, hotel.id, { price_per_night: '0.10' });

    const one = await getFreeRooms(app, hotel.id, { ...STAY, checkOut: '2027-03-13' });
    const longest = await getFreeRooms(app, hotel.id, {
      ...STAY,
      checkIn: '2027-03-02',
      checkOut: findDayAfterToday(1 + maxNights),
    });

    expect(one.json<RoomOfferPage>().items[0]).toMatchObject({ nights: 1, total: { amount: 0.1 } });
    expect(longest.json<RoomOfferPage>().items[0]).toMatchObject({
      nights: maxNights,
      total: { amount: 0.1 * maxNights },
    });
  });

  it('B-11 AC-3: a page takes its share of the offers and the total counts all of them @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const rooms = [
      await insertRoom(db, hotel.id, { price_per_night: '10.00' }),
      await insertRoom(db, hotel.id, { price_per_night: '20.00' }),
      await insertRoom(db, hotel.id, { price_per_night: '30.00' }),
    ];

    const response = await getFreeRooms(app, hotel.id, { ...STAY, size: '2', page: '1' });

    const page = response.json<RoomOfferPage>();
    expect(page.items.map(offer => offer.id)).toEqual([rooms[2]?.id]);
    expect(page).toMatchObject({ total: 3, page: 1, size: 2 });
  });
});

describe('the filters', () => {
  it('B-11 AC-4: the bucket narrows the offers by the rooms of a unit, the last one to so many and more @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const one = await insertRoom(db, hotel.id, { rooms_count: 1, price_per_night: '10.00' });
    const two = await insertRoom(db, hotel.id, { rooms_count: 2, price_per_night: '20.00' });
    const three = await insertRoom(db, hotel.id, { rooms_count: 3, price_per_night: '30.00' });
    const five = await insertRoom(db, hotel.id, { rooms_count: 5, price_per_night: '40.00' });
    const [first, second, last] = PRODUCT_CONFIG.domain.stay.roomsBuckets;

    expect(await searchIds(app, hotel.id, { ...STAY, rooms: first })).toEqual([one.id]);
    expect(await searchIds(app, hotel.id, { ...STAY, rooms: second })).toEqual([two.id]);
    expect(await searchIds(app, hotel.id, { ...STAY, rooms: last })).toEqual([three.id, five.id]);
    expect(await searchIds(app, hotel.id, STAY)).toHaveLength(4);
  });

  it('B-11 AC-4: the category narrows the offers and the filters add up @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const suite = await insertRoom(db, hotel.id, {
      category: 'SUITE',
      rooms_count: 2,
      price_per_night: '10.00',
    });
    await insertRoom(db, hotel.id, { category: 'SUITE', rooms_count: 1, price_per_night: '20.00' });
    await insertRoom(db, hotel.id, {
      category: 'SINGLE',
      rooms_count: 2,
      price_per_night: '30.00',
    });

    expect(await searchIds(app, hotel.id, { ...STAY, category: 'SUITE', rooms: '2' })).toEqual([
      suite.id,
    ]);
    expect(await searchIds(app, hotel.id, { ...STAY, category: 'SUITE' })).toHaveLength(2);
    expect(await searchIds(app, hotel.id, { ...STAY, category: 'SINGLE' })).toHaveLength(1);
  });

  it('B-11 AC-4: a value outside its list is 422 naming the field @BKG-RES-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());

    const rooms = await getFreeRooms(app, hotel.id, { ...STAY, rooms: '4' });
    const category = await getFreeRooms(app, hotel.id, { ...STAY, category: 'PALACE' });
    const size = await getFreeRooms(app, hotel.id, { ...STAY, size: '101' });

    expect(rooms.statusCode).toBe(422);
    expect(readProblemFields(rooms)).toEqual(['rooms']);
    expect(category.statusCode).toBe(422);
    expect(readProblemFields(category)).toEqual(['category']);
    expect(readProblemFields(size)).toEqual(['size']);
  });
});

describe('the stay is checked', () => {
  it('B-11 AC-5: a check-in before today, or beyond the window, is 422 at checkIn and the days of the limits are accepted @BKG-INV-003', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const search = (checkIn: string, checkOut: string) =>
      getFreeRooms(app, hotel.id, { ...STAY, checkIn, checkOut });

    const yesterday = await search(findDayAfterToday(-1), findDayAfterToday(1));
    const farthest = await search(findDayAfterToday(windowDays), findDayAfterToday(windowDays + 1));
    const beyond = await search(
      findDayAfterToday(windowDays + 1),
      findDayAfterToday(windowDays + 2)
    );

    expect(yesterday.statusCode).toBe(422);
    expect(readProblemFields(yesterday)).toEqual(['checkIn']);
    expect(readProblem(yesterday).rule).toBe(RuleId.BkgInv003);
    expect(farthest.statusCode).toBe(200);
    expect(beyond.statusCode).toBe(422);
    expect(readProblemFields(beyond)).toEqual(['checkIn']);
    expect((await search(findDayAfterToday(0), findDayAfterToday(1))).statusCode).toBe(200);
  });

  it('B-11 AC-5: a check-out that is not after the check-in, and a stay of more nights than the longest, are 422 at checkOut @BKG-INV-003', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const search = (checkIn: string, checkOut: string) =>
      getFreeRooms(app, hotel.id, { ...STAY, checkIn, checkOut });

    const same = await search('2027-03-12', '2027-03-12');
    const before = await search('2027-03-12', '2027-03-10');
    const longest = await search('2027-03-02', findDayAfterToday(1 + maxNights));
    const tooLong = await search('2027-03-02', findDayAfterToday(2 + maxNights));

    for (const refused of [same, before, tooLong]) {
      expect(refused.statusCode).toBe(422);
      expect(readProblemFields(refused)).toEqual(['checkOut']);
      expect(readProblem(refused).rule).toBe(RuleId.BkgInv003);
    }
    expect(readProblem(tooLong).detail).toContain(String(maxNights));
    expect(longest.statusCode).toBe(200);
  });

  it('B-11 AC-5: the guests outside their limits, a missing or a broken parameter and an unknown one are 422 naming the field @BKG-INV-002', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());

    const none = await getFreeRooms(app, hotel.id, { ...STAY, guests: String(guestsMin - 1) });
    const many = await getFreeRooms(app, hotel.id, { ...STAY, guests: String(guestsMax + 1) });
    const atLimit = await getFreeRooms(app, hotel.id, { ...STAY, guests: String(guestsMax) });
    const missing = await getFreeRooms(app, hotel.id, { checkIn: STAY.checkIn, guests: '2' });
    const broken = await getFreeRooms(app, hotel.id, { ...STAY, checkIn: '2027-02-30' });
    const unknown = await getFreeRooms(app, hotel.id, { ...STAY, stars: '4' });
    const year0 = await getFreeRooms(app, hotel.id, { ...STAY, checkOut: '0000-01-01' });

    expect(readProblemFields(none)).toEqual(['guests']);
    expect(readProblemFields(many)).toEqual(['guests']);
    expect(atLimit.statusCode).toBe(200);
    expect(readProblemFields(missing)).toEqual(['checkOut']);
    expect(readProblemFields(broken)).toEqual(['checkIn']);
    expect(readProblemFields(unknown)).toEqual(['stars']);
    expect(year0.statusCode).toBe(422);
  });

  it("B-11 AC-5: just before midnight in the hotel's zone that day is still the check-in; a zone ahead has the next day already @BKG-INV-004", async () => {
    const app = await testApp();
    const db = openTestDb();
    const west = await insertHotel(db, { time_zone: 'America/Los_Angeles' });
    const east = await insertHotel(db, { time_zone: 'Pacific/Kiritimati' });
    const today = { checkIn: '2027-03-01', checkOut: '2027-03-02' };
    // 07:59 UTC on the 2nd: Los Angeles (UTC−8) is at 23:59 of the 1st; Kiritimati (UTC+14) is already on the 2nd.
    await setNow(app, '2027-03-02T07:59:00Z');

    const westToday = await getFreeRooms(app, west.id, { ...STAY, ...today });
    const eastToday = await getFreeRooms(app, east.id, { ...STAY, ...today });
    await setNow(app, '2027-03-02T08:00:00Z');
    const westNextDay = await getFreeRooms(app, west.id, { ...STAY, ...today });

    expect(westToday.statusCode).toBe(200);
    expect(eastToday.statusCode).toBe(422);
    expect(readProblemFields(eastToday)).toEqual(['checkIn']);
    expect(westNextDay.statusCode).toBe(422);
  });
});
