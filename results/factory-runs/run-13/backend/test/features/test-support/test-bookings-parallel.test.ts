// B-11 AC-6: POST /test/bookings of different rooms sent at the same moment are all created, also
// while other tests make and remove their staff (QA runs its tests in parallel, each with an admin of its own).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { Role } from '../../../src/core/security.ts';
import { createUser, testApp, TODAY } from '../../support/app.ts';
import {
  insertHotel,
  insertRoom,
  openTestDb,
  waitUntilBlockedOnRowLock,
} from '../../support/db.ts';
import {
  buildBookingBody,
  buildStayAfter,
  createCustomer,
  PHONE,
  postBooking,
} from '../../support/bookings.ts';
import { buildTestBooking, postTestBooking } from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;

const ROOMS = 10;
const ROUNDS = 3;
const VISITOR = { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380501234567' };
const ROUND_STAY_DAYS = 3;

/** A visitor's confirmed booking of the room, as QA sends it. */
const buildVisitorBooking = (roomId: string, checkIn: string, checkOut: string) => ({
  ...buildTestBooking(
    { roomId, customerId: '', checkIn, checkOut },
    { status: StoredBookingStatus.Confirmed }
  ),
  customerId: undefined,
  visitor: VISITOR,
});

/** What another test does at its end: an admin of its own is made, and removed for good with what it made. */
async function makeAndRemoveAdmin(app: App): Promise<void> {
  const admin = await createUser(app, { role: Role.Admin });
  const removed = await app.inject({
    method: 'POST',
    url: '/test/cleanup',
    payload: { userIds: [admin.id] },
  });
  expect(removed.statusCode).toBe(200);
}

describe('test bookings made at once', () => {
  it('B-11 AC-6: bookings of ten rooms sent together, three times, are all created while other tests make and remove their admins @BKG-INV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const rooms = await Promise.all(Array.from({ length: ROOMS }, () => insertRoom(db, hotel.id)));
    await createUser(app, { role: Role.Admin });
    const statuses: number[] = [];
    let churning = true;
    const churn = (async () => {
      while (churning) await makeAndRemoveAdmin(app);
    })();

    for (let round = 0; round < ROUNDS; round++) {
      const checkIn = `2027-03-${String(10 + round * ROUND_STAY_DAYS)}`;
      const checkOut = `2027-03-${String(10 + (round + 1) * ROUND_STAY_DAYS)}`;
      const responses = await Promise.all(
        rooms.map(room => postTestBooking(app, buildVisitorBooking(room.id, checkIn, checkOut)))
      );
      statuses.push(...responses.map(response => response.statusCode));
    }
    churning = false;
    await churn;

    expect(statuses).toEqual(statuses.map(() => 201));
    expect(statuses).toHaveLength(ROOMS * ROUNDS);
  });

  it("B-11 AC-6: a visitor's booking waits for the removal of the staff member it picked and is made by another one @BKG-INV-001", async () => {
    const app = await testApp();
    const db = openTestDb();
    const holder = openTestDb();
    const hotel = await insertHotel(db);
    const room = await insertRoom(db, hotel.id);
    const leaving = await createUser(app, { role: Role.Receptionist, hotelIds: [hotel.id] });
    await createUser(app, { role: Role.Admin });
    let request: ReturnType<typeof postTestBooking> | undefined;

    await holder.transaction().execute(async trx => {
      // The removal of the receptionist of the hotel, as the cleanup of a test does it: the row is held until it commits.
      await trx.deleteFrom('hotel_receptionists').where('user_id', '=', leaving.id).execute();
      await trx.deleteFrom('sessions').where('user_id', '=', leaving.id).execute();
      await trx.deleteFrom('users').where('id', '=', leaving.id).execute();
      request = postTestBooking(app, buildVisitorBooking(room.id, '2027-03-10', '2027-03-13'));
      await waitUntilBlockedOnRowLock(holder);
    });

    const response = await request;
    expect(response?.statusCode).toBe(201);
    const stored = await db
      .selectFrom('bookings')
      .select('created_by')
      .where('room_id', '=', room.id)
      .executeTakeFirstOrThrow();
    expect(stored.created_by).not.toBe(leaving.id);
    const creator = await db
      .selectFrom('users')
      .select('role')
      .where('id', '=', stored.created_by)
      .executeTakeFirstOrThrow();
    expect(creator.role).toBe(Role.Admin);
  });

  it('B-11 AC-6: the real booking of ten customers for ten rooms sent together, three times, are all created while other tests make and remove their admins @BKG-INV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const rooms = await Promise.all(Array.from({ length: ROOMS }, () => insertRoom(db, hotel.id)));
    const customers = await Promise.all(rooms.map(() => createCustomer(app, { phone: PHONE })));
    const statuses: number[] = [];
    let churning = true;
    const churn = (async () => {
      while (churning) await makeAndRemoveAdmin(app);
    })();

    for (let round = 0; round < ROUNDS; round++) {
      const stay = buildStayAfter(TODAY, 9 + round * ROUND_STAY_DAYS, 12 + round * ROUND_STAY_DAYS);
      const responses = await Promise.all(
        rooms.map((room, index) =>
          postBooking(app, customers[index]!.headers, buildBookingBody(room, stay))
        )
      );
      statuses.push(...responses.map(response => response.statusCode));
    }
    churning = false;
    await churn;

    expect(statuses).toEqual(statuses.map(() => 201));
    expect(statuses).toHaveLength(ROOMS * ROUNDS);
  });
});
