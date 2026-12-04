// B-14 AC-1 … AC-7: POST /bookings — a customer books a free room; the booking waits for the hotel.
// "Today" of the tests is TODAY (2027-03-01); the hotel of a test is in Europe/Kyiv (UTC+2 until 28.03).
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import type { Booking } from '../../../src/features/bookings/schemas.ts';
import {
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
  TODAY,
} from '../../support/app.ts';
import {
  buildBookingBody,
  buildStayAfter,
  createCustomer,
  getBooking,
  PHONE,
  postBooking,
} from '../../support/bookings.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { buildTestBooking, makeTestBooking, setNow } from '../../support/stays.ts';
import { Role } from '../../../src/core/security.ts';

const { currency } = PRODUCT_CONFIG.identity;
const { maxNights, windowDays } = PRODUCT_CONFIG.domain.stay;
const STAY = buildStayAfter(TODAY, 9, 12);
const SLOW_TEST_TIMEOUT_MS = 30_000;

/** A hotel with one room of the capacity and the price per night. */
async function createRoom(overrides: { capacity?: number; price_per_night?: string } = {}) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, {
    capacity: 3,
    price_per_night: '100.00',
    ...overrides,
  });
  return { db, hotel, room };
}

describe('POST /bookings: a free room is booked', () => {
  it('B-14 AC-1: a free room is booked REQUESTED for the customer and read at its id; another customer gets 404 @BKG-AUTH-001 @BKG-LC-001 @BKG-RES-001', async () => {
    const app = await testApp();
    const { hotel, room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    const other = await createCustomer(app, { phone: PHONE });

    const response = await postBooking(app, customer.headers, buildBookingBody(room, STAY));

    expect(response.statusCode).toBe(201);
    const booking = response.json<Booking>();
    expect(booking).toMatchObject({
      status: StoredBookingStatus.Requested,
      checkIn: STAY.from,
      checkOut: STAY.to,
      nights: 3,
      guests: 2,
      rejectionReason: null,
      hasReview: false,
      canReview: false,
      room: { id: room.id, name: room.name, category: 'DOUBLE' },
      hotel: {
        id: hotel.id,
        name: hotel.name,
        city: 'Lviv',
        timeZone: 'Europe/Kyiv',
        checkInTime: '14:00',
        deleted: false,
      },
    });
    const read = await getBooking(app, customer.headers, booking.id);
    expect(read.statusCode).toBe(200);
    expect(read.json<Booking>()).toEqual(booking);
    const stolen = await getBooking(app, other.headers, booking.id);
    expect(stolen.statusCode).toBe(404);
    expect(readProblem(stolen).rule).toBeUndefined();
    expect((await getBooking(app, customer.headers, 'not-an-id')).statusCode).toBe(404);
  });

  it('B-14 AC-1: the booking is stored for its customer, created by them, in the stay and the room asked for @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, STAY))
    ).json<Booking>();

    const stored = await db
      .selectFrom('bookings')
      .selectAll()
      .where('id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({
      room_id: room.id,
      owner_id: customer.id,
      created_by: customer.id,
      visitor_phone: null,
      status: StoredBookingStatus.Requested,
      stay: `[${STAY.from},${STAY.to})`,
    });
  });

  it('B-14 AC-2: the price is nights × the price per night, in the product currency, and stays when the room price changes', async () => {
    const app = await testApp();
    const { db, room } = await createRoom({ price_per_night: '1250.50' });
    const customer = await createCustomer(app, { phone: PHONE });

    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, STAY))
    ).json<Booking>();
    await db
      .updateTable('rooms')
      .set({ price_per_night: '999.00' })
      .where('id', '=', room.id)
      .execute();
    const read = (await getBooking(app, customer.headers, booking.id)).json<Booking>();

    expect(booking.price).toEqual({ amount: 3751.5, currency });
    expect(read.price).toEqual({ amount: 3751.5, currency });
    const stored = await db
      .selectFrom('bookings')
      .select('price_per_night')
      .where('id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(stored.price_per_night).toBe('1250.50');
  });
});

describe('POST /bookings: the phone', { timeout: SLOW_TEST_TIMEOUT_MS }, () => {
  it('B-14 AC-3: without a phone in the account and in the request the answer is 422 at phone and nothing is stored', async () => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const customer = await createCustomer(app);

    const response = await postBooking(app, customer.headers, buildBookingBody(room, STAY));

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(['phone']);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toEqual([]);
  });

  it('B-14 AC-3: a phone of the request is saved in the account with the booking, and shows at GET /me', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app);

    const response = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, STAY, { phone: PHONE })
    );

    expect(response.statusCode).toBe(201);
    const me = await app.inject({ method: 'GET', url: '/me', headers: customer.headers });
    expect(me.json<{ phone: string }>().phone).toBe(PHONE);
  });

  it('B-14 AC-3: a booking that is refused leaves the phone of the request unsaved', async () => {
    const app = await testApp();
    const { room } = await createRoom({ capacity: 2 });
    const customer = await createCustomer(app);

    const response = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, STAY, { phone: PHONE, guests: 3 })
    );

    expect(response.statusCode).toBe(422);
    const me = await app.inject({ method: 'GET', url: '/me', headers: customer.headers });
    expect(me.json<{ phone: string | null }>().phone).toBeNull();
  });

  it('B-14 AC-3: the phone of the account is kept when the request carries another', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const response = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, STAY, { phone: '+380671112233' })
    );

    expect(response.statusCode).toBe(201);
    const me = await app.inject({ method: 'GET', url: '/me', headers: customer.headers });
    expect(me.json<{ phone: string }>().phone).toBe(PHONE);
  });

  it.each(['12345', '+38050123456', '0501234567', '', ' '])(
    'B-14 AC-3: the phone "%s" is outside DEF-ACC-10: 422 at phone',
    async phone => {
      const app = await testApp();
      const { room } = await createRoom();
      const customer = await createCustomer(app);

      const response = await postBooking(
        app,
        customer.headers,
        buildBookingBody(room, STAY, { phone })
      );

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['phone']);
    }
  );

  it('B-14 AC-3: two bookings of one customer without a phone, at once, both succeed and keep one phone', async () => {
    const app = await testApp();
    const { db, hotel, room } = await createRoom();
    const second = await insertRoom(db, hotel.id, { capacity: 3 });
    const customer = await createCustomer(app);

    const codes = (
      await Promise.all([
        postBooking(app, customer.headers, buildBookingBody(room, STAY, { phone: PHONE })),
        postBooking(app, customer.headers, buildBookingBody(second, STAY, { phone: PHONE })),
      ])
    ).map(response => response.statusCode);

    expect(codes).toEqual([201, 201]);
    const me = await app.inject({ method: 'GET', url: '/me', headers: customer.headers });
    expect(me.json<{ phone: string }>().phone).toBe(PHONE);
  });
});

// A test makes its customers first, each with a slow password hash: the limit allows for a busy machine.
describe('POST /bookings: the stay of a room', { timeout: SLOW_TEST_TIMEOUT_MS }, () => {
  it('B-14 AC-4: an overlapping stay is 409 naming BKG-INV-001 and stores nothing @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, hotel, room } = await createRoom();
    const first = await createCustomer(app, { phone: PHONE });
    const second = await createCustomer(app, { phone: PHONE });
    await postBooking(app, first.headers, buildBookingBody(room, STAY));
    const overlap = buildStayAfter(TODAY, 10, 13);

    const response = await postBooking(app, second.headers, buildBookingBody(room, overlap));

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgInv001);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
    expect(
      await db.selectFrom('booking_events').select('id').where('hotel_id', '=', hotel.id).execute()
    ).toHaveLength(1);
  });

  it('B-14 AC-4: a stay that starts on the check-out date of another booking, and one that ends on its check-in date, are accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    await postBooking(app, customer.headers, buildBookingBody(room, STAY));

    const after = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 12, 14))
    );
    const before = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 7, 9))
    );

    expect([after.statusCode, before.statusCode]).toEqual([201, 201]);
  });

  it('B-14 AC-4: a stay of a room whose booking was cancelled or rejected is accepted @BKG-INV-001 @BKG-LC-001', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    const stay = {
      roomId: room.id,
      customerId: customer.id,
      checkIn: STAY.from,
      checkOut: STAY.to,
    };
    await makeTestBooking(app, buildTestBooking(stay, { status: StoredBookingStatus.Cancelled }));

    const response = await postBooking(app, customer.headers, buildBookingBody(room, STAY));

    expect(response.statusCode).toBe(201);
  });

  it('B-14 AC-4: two requests at once for one free stay: exactly one is accepted, the other is 409 @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const first = await createCustomer(app, { phone: PHONE });
    const second = await createCustomer(app, { phone: PHONE });

    const responses = await Promise.all([
      postBooking(app, first.headers, buildBookingBody(room, STAY)),
      postBooking(app, second.headers, buildBookingBody(room, STAY)),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([201, 409]);
    const refused = responses.find(response => response.statusCode === 409);
    expect(readProblem(refused!).rule).toBe(RuleId.BkgInv001);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
  });

  it('B-14 AC-4: several requests at once for overlapping stays of one room: one is accepted, none is a 500 @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const customers = await Promise.all(
      [1, 2, 3, 4].map(() => createCustomer(app, { phone: PHONE }))
    );

    const responses = await Promise.all(
      customers.map((customer, index) =>
        postBooking(
          app,
          customer.headers,
          // Every stay ends on the same day, so each pair overlaps: none of them only touches another.
          buildBookingBody(room, buildStayAfter(TODAY, 9 + index, 15))
        )
      )
    );

    expect(responses.map(response => response.statusCode).sort()).toEqual([201, 409, 409, 409]);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
  });

  it('B-14 AC-4: two requests at once for touching stays of one room are both accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const first = await createCustomer(app, { phone: PHONE });
    const second = await createCustomer(app, { phone: PHONE });

    const responses = await Promise.all([
      postBooking(app, first.headers, buildBookingBody(room, STAY)),
      postBooking(app, second.headers, buildBookingBody(room, buildStayAfter(TODAY, 12, 14))),
    ]);

    expect(responses.map(response => response.statusCode)).toEqual([201, 201]);
  });
});

describe('POST /bookings: what the request must hold', () => {
  it.each([0, 4, 100])(
    'B-14 AC-5: %i guests in a room of capacity 3 are 422 at guests, naming the capacity @BKG-INV-002',
    async guests => {
      const app = await testApp();
      const { db, room } = await createRoom({ capacity: 3 });
      const customer = await createCustomer(app, { phone: PHONE });

      const response = await postBooking(
        app,
        customer.headers,
        buildBookingBody(room, STAY, { guests })
      );

      expect(response.statusCode).toBe(422);
      const problem = readProblem(response);
      expect(problem.rule).toBe(RuleId.BkgInv002);
      expect(problem.errors?.map(error => error.field)).toEqual(['guests']);
      expect(problem.detail).toContain('3');
      expect(
        await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
      ).toEqual([]);
    }
  );

  it('B-14 AC-5: a party of exactly the capacity is accepted @BKG-INV-002', async () => {
    const app = await testApp();
    const { room } = await createRoom({ capacity: 3 });
    const customer = await createCustomer(app, { phone: PHONE });

    const response = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, STAY, { guests: 3 })
    );

    expect(response.statusCode).toBe(201);
  });

  it.each([-1, 2_147_483_648, 1.5])(
    'B-14 AC-5: guests %j is 422 at guests, never a 500',
    async guests => {
      const app = await testApp();
      const { room } = await createRoom();
      const customer = await createCustomer(app, { phone: PHONE });

      const response = await postBooking(
        app,
        customer.headers,
        buildBookingBody(room, STAY, { guests })
      );

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toEqual(['guests']);
    }
  );

  it.each([
    ['a check-in in the past', 'checkIn', buildStayAfter(TODAY, -1, 2)],
    ['a check-out on the check-in day', 'checkOut', buildStayAfter(TODAY, 5, 5)],
    ['a check-out before the check-in', 'checkOut', buildStayAfter(TODAY, 5, 4)],
    [`more than ${maxNights} nights`, 'checkOut', buildStayAfter(TODAY, 2, 3 + maxNights)],
    [
      `a check-in more than ${windowDays} days ahead`,
      'checkIn',
      buildStayAfter(TODAY, windowDays + 1, windowDays + 3),
    ],
  ])('B-14 AC-5: %s is 422 naming BKG-INV-003 at %s', async (_name, field, stay) => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const response = await postBooking(app, customer.headers, buildBookingBody(room, stay));

    expect(response.statusCode).toBe(422);
    const problem = readProblem(response);
    expect(problem.rule).toBe(RuleId.BkgInv003);
    expect(problem.errors?.map(error => error.field)).toEqual([field]);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toEqual([]);
  });

  it('B-14 AC-5: a check-in of today is accepted, and one of the day after the limit of the window is not @BKG-INV-003', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const today = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 0, 1))
    );
    const lastDay = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, windowDays, windowDays + 2))
    );
    const tooFar = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, windowDays + 1, windowDays + 2))
    );

    expect([today.statusCode, lastDay.statusCode, tooFar.statusCode]).toEqual([201, 201, 422]);
  });

  it('B-14 AC-5: today is the hotel day, not the server day: late in the evening in UTC the hotel is already in tomorrow @BKG-INV-004', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    // 22:30 UTC on 1 March is 00:30 on 2 March in Kyiv.
    await setNow(app, '2027-03-01T22:30:00Z');

    const server = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 0, 1))
    );
    const hotel = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, buildStayAfter(TODAY, 1, 2))
    );

    expect(server.statusCode).toBe(422);
    expect(readProblem(server).rule).toBe(RuleId.BkgInv003);
    expect(hotel.statusCode).toBe(201);
  });

  it('B-14 AC-5: an unknown room, a malformed id and a deleted room are 404', async () => {
    const app = await testApp();
    const { db, room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    const unknown = '3f1c1a7e-8a0b-4f55-9c2d-1b7d2e6a9f10';
    await db
      .updateTable('rooms')
      .set({ deleted_at: new Date('2027-02-01T00:00:00Z') })
      .where('id', '=', room.id)
      .execute();

    const statuses = await Promise.all(
      [unknown, 'not-an-id', room.id].map(
        async roomId =>
          (await postBooking(app, customer.headers, buildBookingBody({ id: roomId }, STAY)))
            .statusCode
      )
    );

    expect(statuses).toEqual([404, 404, 404]);
  });

  it('B-14 AC-5: a body with a field the contract does not have, or without a required one, is 422', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const extra = await postBooking(
      app,
      customer.headers,
      buildBookingBody(room, STAY, { status: 'CONFIRMED' })
    );
    const missing = await postBooking(app, customer.headers, {
      roomId: room.id,
      checkIn: STAY.from,
    });

    expect(extra.statusCode).toBe(422);
    expect(readProblemFields(extra)).toEqual(['status']);
    expect(readProblemFields(missing)).toEqual(['checkOut', 'guests']);
  });
});

describe('the session and the role', () => {
  it('B-14 AC-6: without a session both operations are 401 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { room } = await createRoom();

    const post = await postBooking(app, undefined, buildBookingBody(room, STAY));
    const get = await getBooking(app, undefined, room.id);

    expect([post.statusCode, get.statusCode]).toEqual([401, 401]);
  });

  it.each([Role.Receptionist, Role.Admin])(
    'B-14 AC-6: a %s is 403 on both operations and books nothing @BKG-AUTH-001',
    async role => {
      const app = await testApp();
      const { db, room } = await createRoom();
      const staff = await createSignedInUser(app, role);
      const headers = { authorization: `Bearer ${staff.session.accessToken}` };
      const own = await createCustomer(app, { phone: PHONE });
      const booking = (
        await postBooking(app, own.headers, buildBookingBody(room, STAY))
      ).json<Booking>();

      const post = await postBooking(
        app,
        headers,
        buildBookingBody(room, buildStayAfter(TODAY, 20, 22))
      );
      const get = await getBooking(app, headers, booking.id);

      expect([post.statusCode, get.statusCode]).toEqual([403, 403]);
      expect(readProblem(post).rule).toBe(RuleId.BkgAuth001);
      expect(
        await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
      ).toHaveLength(1);
    }
  );
});

describe('the event of the booking', () => {
  it('B-14 AC-7: one BookingCreated event is stored with the booking, for the hotel, the stay and the customer @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, hotel, room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, STAY))
    ).json<Booking>();

    const events = await db
      .selectFrom('booking_events')
      .selectAll()
      .where('booking_id', '=', booking.id)
      .execute();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'BOOKING_CREATED',
      hotel_id: hotel.id,
      actor_id: customer.id,
      stay: `[${STAY.from},${STAY.to})`,
      reason: null,
      processed_at: null,
    });
  });

  it('B-14 AC-7: a refused booking stores no event: not a conflict, not a refused party, not a refused stay @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, hotel, room } = await createRoom({ capacity: 2 });
    const customer = await createCustomer(app, { phone: PHONE });
    await postBooking(app, customer.headers, buildBookingBody(room, STAY));

    const refused = await Promise.all([
      postBooking(app, customer.headers, buildBookingBody(room, STAY)),
      postBooking(
        app,
        customer.headers,
        buildBookingBody(room, buildStayAfter(TODAY, 20, 22), { guests: 3 })
      ),
      postBooking(app, customer.headers, buildBookingBody(room, buildStayAfter(TODAY, -3, 2))),
    ]);

    expect(refused.map(response => response.statusCode)).toEqual([409, 422, 422]);
    expect(
      await db.selectFrom('booking_events').select('id').where('hotel_id', '=', hotel.id).execute()
    ).toHaveLength(1);
  });
});
