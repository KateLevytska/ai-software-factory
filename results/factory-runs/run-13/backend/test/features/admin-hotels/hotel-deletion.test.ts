// B-23 AC-1 … AC-5: DELETE /admin/hotels/{hotelId} — what keeps a hotel, where a deleted one is gone,
// what the bookings already over keep, the deletion against a booking that arrives together, and who may call it.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import { TODAY, bearer, createSignedInUser, readProblem, testApp } from '../../support/app.ts';
import { buildBookingBody, getBooking, listBookings, postBooking } from '../../support/bookings.ts';
import { getDestinations, listHotelIds } from '../../support/catalog.ts';
import { insertBooking, openTestDb, waitUntilBlockedOnRowLock } from '../../support/db.ts';
import {
  COMING,
  GOING_ON,
  OVER,
  deleteHotel,
  insertBookedRoom,
  type StayDays,
} from '../../support/deletion.ts';
import { createReceptionist, listDeskBookings, listDeskHotels } from '../../support/desk.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { getHotelPage } from '../../support/stays.ts';
import { buildStayAfter } from '../../support/bookings.ts';

const OPEN: ReadonlyArray<[StoredBookingStatus, StayDays]> = [
  [StoredBookingStatus.Requested, COMING],
  [StoredBookingStatus.NeedsCall, COMING],
  [StoredBookingStatus.Confirmed, COMING],
  [StoredBookingStatus.Confirmed, GOING_ON],
];
const CLOSED: ReadonlyArray<[StoredBookingStatus, StayDays]> = [
  [StoredBookingStatus.Confirmed, OVER],
  [StoredBookingStatus.Cancelled, COMING],
  [StoredBookingStatus.Rejected, COMING],
];

describe('which hotels are deleted', () => {
  it('B-23 AC-1: a booking not yet over keeps the hotel: 409 naming BKG-RES-003, and the hotel and its room stay @BKG-RES-003 @BKG-LC-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    for (const [status, days] of OPEN) {
      const { hotel } = await insertBookedRoom(app, { status, days });

      const response = await deleteHotel(app, admin, hotel.id);

      expect(response.statusCode, `${status} ${days.from}`).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgRes003);
      expect((await getHotelPage(app, hotel.id)).statusCode).toBe(200);
      const rooms = await openTestDb()
        .selectFrom('rooms')
        .select('deleted_at')
        .where('hotel_id', '=', hotel.id)
        .execute();
      expect(rooms.map(room => room.deleted_at)).toEqual([null]);
    }
  });

  it('B-23 AC-1: a hotel whose bookings are completed, cancelled or rejected is deleted with its rooms @BKG-RES-003 @BKG-LC-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    for (const [status, days] of CLOSED) {
      const { hotel, room } = await insertBookedRoom(app, { status, days });

      const response = await deleteHotel(app, admin, hotel.id);

      expect(response.statusCode, status).toBe(204);
      expect(response.body).toBe('');
      const row = await openTestDb()
        .selectFrom('rooms')
        .select('deleted_at')
        .where('id', '=', room.id)
        .executeTakeFirstOrThrow();
      expect(row.deleted_at).toBeInstanceOf(Date);
    }
  });

  it('B-23 AC-1: a hotel with no booking at all is deleted, and deleting it again is 404 @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel } = await insertBookedRoom(app);

    expect((await deleteHotel(app, admin, hotel.id)).statusCode).toBe(204);
    expect((await deleteHotel(app, admin, hotel.id)).statusCode).toBe(404);
  });
});

describe('where a deleted hotel is gone', () => {
  it('B-23 AC-2: a deleted hotel is 404 on its page and absent from the search, the destinations, the popular hotels, the admin and the desk @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room } = await insertBookedRoom(app);
    const kept = await insertBookedRoom(app);
    const receptionist = await createReceptionist(app, [hotel.id, kept.hotel.id]);
    const city = `QA City ${randomUUID()}`;
    await openTestDb()
      .updateTable('hotels')
      .set({ city })
      .where('id', 'in', [hotel.id, kept.hotel.id])
      .execute();
    expect(await listHotelIds(app, { city })).toContain(hotel.id);

    expect((await deleteHotel(app, admin, hotel.id)).statusCode).toBe(204);

    expect((await getHotelPage(app, hotel.id)).statusCode).toBe(404);
    expect(await listHotelIds(app, { city })).toEqual([kept.hotel.id]);
    const destinations = (await getDestinations(app, { query: city })).json<{
      items: Array<{ hotelId?: string }>;
    }>();
    expect(JSON.stringify(destinations)).not.toContain(hotel.id);
    const popular = await app.inject({ method: 'GET', url: '/hotels/popular?limit=12' });
    expect(popular.body).not.toContain(hotel.id);
    expect(
      (await app.inject({ method: 'GET', url: `/admin/hotels/${hotel.id}`, headers: admin }))
        .statusCode
    ).toBe(404);
    const adminList = await app.inject({
      method: 'GET',
      url: '/admin/hotels',
      headers: admin,
      query: { query: city },
    });
    expect(adminList.json<{ items: Array<{ id: string }> }>().items.map(item => item.id)).toEqual([
      kept.hotel.id,
    ]);
    const desk = (await listDeskHotels(app, receptionist.headers)).json<{
      items: Array<{ id: string; rooms: Array<{ id: string }> }>;
    }>();
    expect(desk.items.map(item => item.id)).toEqual([kept.hotel.id]);
    expect(JSON.stringify(desk)).not.toContain(room.id);
  });
});

describe('what the bookings already over keep', () => {
  it('B-23 AC-3: a completed booking of the deleted hotel still shows the names of the hotel and the room to its owner and the front desk @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room, customer, booking } = await insertBookedRoom(app, {
      status: StoredBookingStatus.Confirmed,
      days: OVER,
    });
    const receptionist = await createReceptionist(app, [hotel.id]);

    expect((await deleteHotel(app, admin, hotel.id)).statusCode).toBe(204);

    const mine = (await listBookings(app, customer.headers, { tab: 'past' })).json<{
      items: Array<{
        id: string;
        status: string;
        hotel: { name: string; deleted: boolean };
        room: { name: string };
      }>;
    }>();
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({
      id: booking?.id,
      status: 'COMPLETED',
      hotel: { name: hotel.name, deleted: true },
      room: { name: room.name },
    });
    expect(
      (await getBooking(app, customer.headers, booking?.id ?? '')).json<{
        hotel: { name: string };
      }>().hotel.name
    ).toBe(hotel.name);
    const desk = (await listDeskBookings(app, receptionist.headers)).json<{
      items: Array<{ id: string; hotel: { name: string }; room: { name: string } }>;
    }>();
    expect(desk.items).toHaveLength(1);
    expect(desk.items[0]).toMatchObject({
      id: booking?.id,
      hotel: { name: hotel.name },
      room: { name: room.name },
    });
  });
});

describe('a deletion and a booking that arrive together', () => {
  it('B-23 AC-4: a booking made while the deletion holds the hotel is refused 404 and the hotel is gone @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room, customer } = await insertBookedRoom(app);
    const db = openTestDb();
    let booking: ReturnType<typeof postBooking> | undefined;

    const deletion = db.transaction().execute(async trx => {
      await trx.selectFrom('rooms').select('id').where('id', '=', room.id).forUpdate().execute();
      booking = postBooking(
        app,
        customer.headers,
        buildBookingBody(room, buildStayAfter(TODAY, 5, 7))
      );
      await waitUntilBlockedOnRowLock(db);
      await trx
        .updateTable('rooms')
        .set({ deleted_at: new Date('2027-03-01T10:00:00Z') })
        .where('id', '=', room.id)
        .execute();
      await trx
        .updateTable('hotels')
        .set({ deleted_at: new Date('2027-03-01T10:00:00Z') })
        .where('id', '=', hotel.id)
        .execute();
    });
    await deletion;

    expect((await booking)?.statusCode).toBe(404);
    expect((await deleteHotel(app, admin, hotel.id)).statusCode).toBe(404);
  });

  it('B-23 AC-4: a deletion that waits for a booking holding the room sees it and is 409 @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room, owner } = await insertBookedRoom(app);
    const db = openTestDb();
    let deletion: ReturnType<typeof deleteHotel> | undefined;

    await db.transaction().execute(async trx => {
      await trx.selectFrom('rooms').select('id').where('id', '=', room.id).forShare().execute();
      deletion = deleteHotel(app, admin, hotel.id);
      await waitUntilBlockedOnRowLock(db);
      await insertBooking(
        trx,
        { room, customer: owner },
        { stay: `[${buildStayAfter(TODAY, 5, 7).from},${buildStayAfter(TODAY, 5, 7).to})` }
      );
    });

    expect((await deletion)?.statusCode).toBe(409);
    expect((await getHotelPage(app, hotel.id)).statusCode).toBe(200);
  });

  it('B-23 AC-4: of a deletion and a booking sent at once exactly one is accepted, whichever comes first @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const outcomes: string[] = [];
    for (let round = 0; round < 5; round++) {
      const { hotel, room, customer } = await insertBookedRoom(app);
      const [deleted, booked] = await Promise.all([
        deleteHotel(app, admin, hotel.id),
        postBooking(app, customer.headers, buildBookingBody(room, buildStayAfter(TODAY, 5, 7))),
      ]);
      outcomes.push(`${deleted.statusCode}/${booked.statusCode}`);
    }
    for (const outcome of outcomes) expect(['204/404', '409/201']).toContain(outcome);
  });
});

describe('who may delete a hotel', () => {
  it('B-23 AC-5: an unknown or malformed id is 404, no session 401, a customer or a receptionist 403, and nothing is deleted @BKG-AUTH-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel } = await insertBookedRoom(app);
    const customer = bearer((await createSignedInUser(app, Role.Customer)).session);
    const receptionist = await createReceptionist(app, [hotel.id]);

    expect((await deleteHotel(app, admin, randomUUID())).statusCode).toBe(404);
    expect((await deleteHotel(app, admin, 'not-an-id')).statusCode).toBe(404);
    expect((await deleteHotel(app, undefined, hotel.id)).statusCode).toBe(401);
    expect((await deleteHotel(app, customer, hotel.id)).statusCode).toBe(403);
    expect((await deleteHotel(app, receptionist.headers, hotel.id)).statusCode).toBe(403);
    expect((await getHotelPage(app, hotel.id)).statusCode).toBe(200);
  });
});

describe('the browser calls the deletions', () => {
  it('B-23 AC-5: a preflight of DELETE is allowed for the web origin and not for another @BKG-RES-003', async () => {
    const app = await testApp();
    const { corsOrigin } = app.deps.config;
    const sendPreflight = (origin: string) =>
      app.inject({
        method: 'OPTIONS',
        url: `/admin/rooms/${randomUUID()}`,
        headers: {
          origin,
          'access-control-request-method': 'DELETE',
          'access-control-request-headers': 'authorization',
        },
      });

    const allowed = await sendPreflight(corsOrigin);
    const other = await sendPreflight('https://other.example.test');

    expect(allowed.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(allowed.headers['access-control-allow-methods']).toContain('DELETE');
    // The server names only its configured origin: a browser on another origin is not allowed by it.
    expect(other.headers['access-control-allow-origin']).toBe(corsOrigin);
    expect(other.headers['access-control-allow-origin']).not.toBe('https://other.example.test');
  });
});
