// B-13 AC-1 … AC-3: GET /hotels/popular — the most booked hotels of the last 30 days with their rooms free tonight.
// Every test sets its own "now" far from the other tests' data, so only its own bookings make a hotel popular.
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import type { PopularHotelList } from '../../../src/features/hotels/schemas.ts';
import { readProblemFields, testApp } from '../../support/app.ts';
import { insertBookingOfRoom } from '../../support/catalog.ts';
import {
  buildStay,
  insertBooking,
  insertHotel,
  insertPhoto,
  insertRoom,
  insertUser,
  openTestDb,
} from '../../support/db.ts';
import { addDays, setNow } from '../../support/stays.ts';

const { popularHotels } = PRODUCT_CONFIG.domain.pages;
/** Each test lives in a slot of its own: 100 days apart, so one test's bookings are never in another's 30 days. */
const SLOT_DAYS = 100;
const FIRST_NOW = Date.parse('2028-06-15T12:00:00Z');
const buildNowOfSlot = (slot: number) => new Date(FIRST_NOW + slot * SLOT_DAYS * 86_400_000);
const DAY_MS = 86_400_000;
const POPULAR_LIMIT_MAX = 12;

async function readPopular(app: FastifyInstance, query = ''): Promise<PopularHotelList> {
  const response = await app.inject({ method: 'GET', url: `/hotels/popular${query}` });
  expect(response.statusCode).toBe(200);
  return response.json();
}

/** A hotel with one room, booked `count` times (made at `createdAt`) in stays that never touch tonight. */
interface BookedHotel {
  readonly name: string;
  readonly count: number;
  readonly createdAt: Date;
  readonly status?: StoredBookingStatus;
}

async function insertBookedHotel(db: ReturnType<typeof openTestDb>, booked: BookedHotel) {
  const { name, count, createdAt, status } = booked;
  const hotel = await insertHotel(db, { name });
  const room = await insertRoom(db, hotel.id);
  for (let index = 0; index < count; index++)
    await insertBookingOfRoom(db, room, { index, createdAt, status });
  return { hotel, room };
}

describe('the popular hotels of the home page', () => {
  it('B-13 AC-1: a visitor gets the most booked hotels first, then by name, then by id, without the count @BKG-HOME-001', async () => {
    const app = await testApp();
    const NOW = buildNowOfSlot(0);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const aWhileAgo = new Date(NOW.getTime() - 20 * DAY_MS);
    const prefix = `QA Popular ${NOW.getTime()}`;
    const busiest = await insertBookedHotel(db, {
      name: `${prefix} C`,
      count: 3,
      createdAt: aWhileAgo,
    });
    const tiedB = await insertBookedHotel(db, { name: `${prefix} B`, count: 2, createdAt: NOW });
    const tiedA = await insertBookedHotel(db, {
      name: `${prefix} A`,
      count: 2,
      createdAt: aWhileAgo,
    });
    const single = await insertBookedHotel(db, { name: `${prefix} D`, count: 1, createdAt: NOW });

    const body = await readPopular(app, '?limit=12');

    const ids = body.items.map(item => item.id);
    expect(ids.slice(0, 4)).toEqual([busiest, tiedA, tiedB, single].map(found => found.hotel.id));
    expect(body.items[0]).not.toHaveProperty('popularity');
    expect(Object.keys(body)).toEqual(['items']);
  });

  it('B-13 AC-1: a booking made earlier, a cancelled and a rejected one do not count @BKG-HOME-001', async () => {
    const app = await testApp();
    const NOW = buildNowOfSlot(1);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const prefix = `QA Popular ${NOW.getTime()} uncounted`;
    const counted = await insertBookedHotel(db, {
      name: `${prefix} Z counted`,
      count: 1,
      createdAt: NOW,
    });
    const edge = new Date(NOW.getTime() - 30 * DAY_MS);
    const old = await insertBookedHotel(db, { name: `${prefix} A old`, count: 2, createdAt: edge });
    const cancelled = await insertBookedHotel(db, {
      name: `${prefix} B cancelled`,
      count: 2,
      createdAt: NOW,
      status: StoredBookingStatus.Cancelled,
    });
    const rejected = await insertBookedHotel(db, {
      name: `${prefix} C rejected`,
      count: 2,
      createdAt: NOW,
      status: StoredBookingStatus.Rejected,
    });

    const body = await readPopular(app, '?limit=12');

    const ids = body.items.map(item => item.id);
    expect(ids[0]).toBe(counted.hotel.id);
    const listed = [old, cancelled, rejected].map(found => ids.indexOf(found.hotel.id));
    for (const position of listed) expect(position === -1 || position > 0).toBe(true);
  });

  it('B-13 AC-1: without a limit the configured number of hotels is answered, a deleted hotel never @BKG-HOME-001', async () => {
    const app = await testApp();
    const NOW = buildNowOfSlot(2);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const prefix = `QA Popular ${NOW.getTime()} default`;
    const deleted = await insertBookedHotel(db, {
      name: `${prefix} deleted`,
      count: popularHotels + 2,
      createdAt: NOW,
    });
    await db
      .updateTable('hotels')
      .set({ deleted_at: NOW })
      .where('id', '=', deleted.hotel.id)
      .execute();
    for (let index = 0; index <= popularHotels; index++)
      await insertBookedHotel(db, { name: `${prefix} ${index}`, count: 1, createdAt: NOW });

    const body = await readPopular(app);

    expect(body.items).toHaveLength(popularHotels);
    expect(body.items.map(item => item.id)).not.toContain(deleted.hotel.id);
  });

  it('B-13 AC-2: an item has the id, name, city, stars, the photo or none and the rooms free tonight @BKG-HOME-001', async () => {
    const app = await testApp();
    const NOW = buildNowOfSlot(3);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const prefix = `QA Popular ${NOW.getTime()} item`;
    const withPhoto = await insertBookedHotel(db, {
      name: `${prefix} A`,
      count: 2,
      createdAt: NOW,
    });
    const photoId = await insertPhoto(db, { hotel_id: withPhoto.hotel.id });
    const bare = await insertBookedHotel(db, { name: `${prefix} B`, count: 1, createdAt: NOW });
    await insertRoom(db, bare.hotel.id);

    const body = await readPopular(app, '?limit=12');

    const first = body.items.find(item => item.id === withPhoto.hotel.id);
    const second = body.items.find(item => item.id === bare.hotel.id);
    expect(first).toMatchObject({
      name: withPhoto.hotel.name,
      city: withPhoto.hotel.city,
      stars: withPhoto.hotel.stars,
      freeRoomsTonight: 1,
    });
    expect(first?.photo?.id).toBe(photoId.id);
    expect(second).toMatchObject({ freeRoomsTonight: 2 });
    expect(second).not.toHaveProperty('photo');
  });

  it("B-13 AC-2: a room booked tonight is not free, one whose booking checks out today is, in the hotel's own zone @BKG-HOME-001 @BKG-INV-004", async () => {
    const app = await testApp();
    // 22:30 UTC is already the next day in Kyiv (UTC+3 in summer): its today is `day + 1`, UTC's is `day`.
    const day = buildNowOfSlot(5).toISOString().slice(0, 10);
    const NOW = new Date(`${day}T22:30:00Z`);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const prefix = `QA Popular ${NOW.getTime()} zone`;
    const customer = await insertUser(db);
    const bookRoom = async (zone: string, name: string, stay: string) => {
      const hotel = await insertHotel(db, { name: `${prefix} ${name}`, time_zone: zone });
      const room = await insertRoom(db, hotel.id);
      await insertBooking(db, { room, customer }, { stay, created_at: NOW });
      return hotel;
    };
    const overTonight = buildStay(addDays(day, -1), addDays(day, 1));
    const kyiv = await bookRoom('Europe/Kyiv', 'Kyiv', overTonight);
    const utc = await bookRoom('UTC', 'UTC', overTonight);
    const checkedOut = await bookRoom('UTC', 'out', buildStay(addDays(day, -2), day));

    const body = await readPopular(app, '?limit=12');

    const free = (id: string) => body.items.find(item => item.id === id)?.freeRoomsTonight;
    expect(free(kyiv.id)).toBe(1);
    expect(free(utc.id)).toBe(0);
    expect(free(checkedOut.id)).toBe(1);
  });

  it('B-13 AC-3: a limit from 1 to 12 is applied @BKG-HOME-001', async () => {
    const app = await testApp();
    const NOW = buildNowOfSlot(4);
    await setNow(app, NOW.toISOString());
    const db = openTestDb();
    const prefix = `QA Popular ${NOW.getTime()} limit`;
    for (let index = 0; index < 3; index++)
      await insertBookedHotel(db, { name: `${prefix} ${index}`, count: 1, createdAt: NOW });

    const one = await readPopular(app, '?limit=1');
    const many = await readPopular(app, `?limit=${POPULAR_LIMIT_MAX}`);

    expect(one.items).toHaveLength(1);
    expect(many.items.length).toBeGreaterThanOrEqual(3);
    expect(many.items.length).toBeLessThanOrEqual(POPULAR_LIMIT_MAX);
  });

  it.each(['0', '13', '-1', 'x', '1.5'])(
    'B-13 AC-3: limit=%s is a 422 at the field limit @BKG-HOME-001',
    async limit => {
      const app = await testApp();

      const response = await app.inject({ method: 'GET', url: `/hotels/popular?limit=${limit}` });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain('limit');
    }
  );
});
