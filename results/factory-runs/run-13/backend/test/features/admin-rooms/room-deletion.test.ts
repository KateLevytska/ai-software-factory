// B-23 AC-1 … AC-5: DELETE /admin/rooms/{roomId} — what keeps a room, where a deleted one is gone, what the
// bookings already over keep, the deletion against a booking that arrives together, and who may call it.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import { TODAY, bearer, createSignedInUser, readProblem, testApp } from '../../support/app.ts';
import {
  buildBookingBody,
  buildStayAfter,
  listBookings,
  postBooking,
} from '../../support/bookings.ts';
import {
  buildStay,
  insertBooking,
  insertRoom,
  openTestDb,
  waitUntilBlockedOnRowLock,
} from '../../support/db.ts';
import {
  COMING,
  GOING_ON,
  OVER,
  deleteRoom,
  insertBookedRoom,
  type StayDays,
} from '../../support/deletion.ts';
import { createReceptionist, listDeskBookings, listDeskHotels } from '../../support/desk.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { getFreeRooms } from '../../support/stays.ts';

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

const readDeletedAt = async (roomId: string): Promise<Date | null> =>
  (
    await openTestDb()
      .selectFrom('rooms')
      .select('deleted_at')
      .where('id', '=', roomId)
      .executeTakeFirstOrThrow()
  ).deleted_at;

describe('which rooms are deleted', () => {
  it('B-23 AC-1: a booking not yet over keeps the room: 409 naming BKG-RES-003 and the room stays @BKG-RES-003 @BKG-LC-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    for (const [status, days] of OPEN) {
      const { room } = await insertBookedRoom(app, { status, days });

      const response = await deleteRoom(app, admin, room.id);

      expect(response.statusCode, `${status} ${days.from}`).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgRes003);
      expect(await readDeletedAt(room.id)).toBeNull();
    }
  });

  it('B-23 AC-1: a room whose bookings are completed, cancelled or rejected is deleted, and only that room @BKG-RES-003 @BKG-LC-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    for (const [status, days] of CLOSED) {
      const { hotel, room } = await insertBookedRoom(app, { status, days });
      const sibling = await insertRoom(openTestDb(), hotel.id);

      const response = await deleteRoom(app, admin, room.id);

      expect(response.statusCode, status).toBe(204);
      expect(response.body).toBe('');
      expect(await readDeletedAt(room.id)).toBeInstanceOf(Date);
      expect(await readDeletedAt(sibling.id)).toBeNull();
    }
  });

  it('B-23 AC-1: a booking of another room of the hotel does not keep the room, and deleting it again is 404 @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const busy = await insertBookedRoom(app, {
      status: StoredBookingStatus.Confirmed,
      days: COMING,
    });
    const free = await insertRoom(openTestDb(), busy.hotel.id);

    expect((await deleteRoom(app, admin, free.id)).statusCode).toBe(204);
    expect((await deleteRoom(app, admin, free.id)).statusCode).toBe(404);
    expect(await readDeletedAt(busy.room.id)).toBeNull();
  });
});

describe('where a deleted room is gone', () => {
  it('B-23 AC-2: a deleted room is absent from the free rooms, the admin list and the desk, and booking it is 404 @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room, customer } = await insertBookedRoom(app);
    const kept = await insertRoom(openTestDb(), hotel.id);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const stay = buildStayAfter(TODAY, 5, 7);
    const query = { checkIn: stay.from, checkOut: stay.to, guests: '2' };
    const freeBefore = (await getFreeRooms(app, hotel.id, query)).json<{
      items: Array<{ id: string }>;
    }>();
    expect(freeBefore.items.map(offer => offer.id).sort()).toEqual([kept.id, room.id].sort());

    expect((await deleteRoom(app, admin, room.id)).statusCode).toBe(204);

    const free = (await getFreeRooms(app, hotel.id, query)).json<{
      items: Array<{ id: string }>;
    }>();
    expect(free.items.map(offer => offer.id)).toEqual([kept.id]);
    const rooms = await app.inject({
      method: 'GET',
      url: `/admin/hotels/${hotel.id}/rooms`,
      headers: admin,
    });
    expect(rooms.json<{ items: Array<{ id: string }> }>().items.map(item => item.id)).toEqual([
      kept.id,
    ]);
    expect(
      (await app.inject({ method: 'GET', url: `/admin/rooms/${room.id}`, headers: admin }))
        .statusCode
    ).toBe(404);
    const desk = await listDeskHotels(app, receptionist.headers);
    expect(
      desk
        .json<{ items: Array<{ rooms: Array<{ id: string }> }> }>()
        .items[0]?.rooms.map(item => item.id)
    ).toEqual([kept.id]);
    const booking = await postBooking(app, customer.headers, buildBookingBody(room, stay));
    expect(booking.statusCode).toBe(404);
  });
});

describe('what the bookings already over keep', () => {
  it('B-23 AC-3: a completed booking of the deleted room still shows the names of the hotel and the room to its owner and the front desk @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room, customer, booking } = await insertBookedRoom(app, {
      status: StoredBookingStatus.Confirmed,
      days: OVER,
    });
    const receptionist = await createReceptionist(app, [hotel.id]);

    expect((await deleteRoom(app, admin, room.id)).statusCode).toBe(204);

    const mine = (await listBookings(app, customer.headers, { tab: 'past' })).json<{
      items: Array<{ id: string; status: string; hotel: { name: string }; room: { name: string } }>;
    }>();
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({
      id: booking?.id,
      status: 'COMPLETED',
      hotel: { name: hotel.name },
      room: { name: room.name },
    });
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
  it('B-23 AC-4: a booking made while the deletion holds the room waits and is refused 404 after it @BKG-RES-003', async () => {
    const app = await testApp();
    const { room, customer } = await insertBookedRoom(app);
    const db = openTestDb();
    let booking: ReturnType<typeof postBooking> | undefined;

    await db.transaction().execute(async trx => {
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
    });

    expect((await booking)?.statusCode).toBe(404);
  });

  it('B-23 AC-4: a deletion that waits for a booking holding the room sees the booking and is 409 @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { room, owner } = await insertBookedRoom(app);
    const db = openTestDb();
    const stay = buildStayAfter(TODAY, 5, 7);
    let deletion: ReturnType<typeof deleteRoom> | undefined;

    await db.transaction().execute(async trx => {
      await trx.selectFrom('rooms').select('id').where('id', '=', room.id).forShare().execute();
      deletion = deleteRoom(app, admin, room.id);
      await waitUntilBlockedOnRowLock(db);
      await insertBooking(trx, { room, customer: owner }, { stay: buildStay(stay.from, stay.to) });
    });

    expect((await deletion)?.statusCode).toBe(409);
    expect(await readDeletedAt(room.id)).toBeNull();
  });

  it('B-23 AC-4: of a deletion and a booking sent at once exactly one is accepted, whichever comes first @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const outcomes: string[] = [];
    for (let round = 0; round < 5; round++) {
      const { room, customer } = await insertBookedRoom(app);
      const [deleted, booked] = await Promise.all([
        deleteRoom(app, admin, room.id),
        postBooking(app, customer.headers, buildBookingBody(room, buildStayAfter(TODAY, 5, 7))),
      ]);
      outcomes.push(`${deleted.statusCode}/${booked.statusCode}`);
    }
    for (const outcome of outcomes) expect(['204/404', '409/201']).toContain(outcome);
  });
});

describe('who may delete a room', () => {
  it('B-23 AC-5: an unknown or malformed id is 404, no session 401, a customer or a receptionist 403, and nothing is deleted @BKG-AUTH-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);
    const { hotel, room } = await insertBookedRoom(app);
    const customer = bearer((await createSignedInUser(app, Role.Customer)).session);
    const receptionist = await createReceptionist(app, [hotel.id]);

    expect((await deleteRoom(app, admin, randomUUID())).statusCode).toBe(404);
    expect((await deleteRoom(app, admin, 'not-an-id')).statusCode).toBe(404);
    expect((await deleteRoom(app, undefined, room.id)).statusCode).toBe(401);
    expect((await deleteRoom(app, customer, room.id)).statusCode).toBe(403);
    expect((await deleteRoom(app, receptionist.headers, room.id)).statusCode).toBe(403);
    expect(await readDeletedAt(room.id)).toBeNull();
  });
});
