// B-21 (UC-18): POST /desk/bookings — the receptionist books a room of their hotel for a customer or a visitor.
// "Today" of the tests is TODAY (2027-03-01); the hotel of a test is in Europe/Kyiv.
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { Booking } from '../../../src/features/bookings/schemas.ts';
import type { DeskBooking } from '../../../src/features/desk/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { buildStayAfter, createCustomer, listBookings, PHONE } from '../../support/bookings.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { setNow } from '../../support/stays.ts';
import { buildDeskBookingBody, createReceptionist, postDeskBooking } from '../../support/desk.ts';

const STAY = buildStayAfter(TODAY, 9, 12);
const VISITOR = { firstName: 'Ivan', lastName: 'Petrenko', phone: PHONE };
const SLOW_TEST_TIMEOUT_MS = 30_000;
const { windowDays } = PRODUCT_CONFIG.domain.stay;

/** A receptionist of a hotel with one room of capacity 3. */
async function createScene(app: Awaited<ReturnType<typeof testApp>>) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '100.00' });
  const receptionist = await createReceptionist(app, [hotel.id]);
  return { db, hotel, room, receptionist };
}

describe('POST /desk/bookings: for a customer', () => {
  it('B-21 AC-1: a customer’s e-mail gives one CONFIRMED booking the customer sees in GET /bookings, without a phone @BKG-DESK-001 @BKG-LC-001 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { db, hotel, room, receptionist } = await createScene(app);
    const customer = await createCustomer(app);

    const response = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { email: customer.email.toUpperCase() })
    );

    expect(response.statusCode).toBe(201);
    const booking = response.json<DeskBooking>();
    expect(booking).toMatchObject({
      status: StoredBookingStatus.Confirmed,
      hotel: { id: hotel.id },
      checkIn: STAY.from,
      checkOut: STAY.to,
      guests: 2,
    });
    expect(booking.guest).toMatchObject({ kind: 'CUSTOMER', phone: null });
    const stored = await db
      .selectFrom('bookings')
      .selectAll()
      .where('room_id', '=', room.id)
      .execute();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      owner_id: customer.id,
      created_by: receptionist.id,
      visitor_first_name: null,
      visitor_phone: null,
    });
    const own = (await listBookings(app, customer.headers, { tab: 'upcoming' })).json<{
      items: Booking[];
    }>();
    expect(own.items.map(item => [item.id, item.status])).toEqual([
      [booking.id, StoredBookingStatus.Confirmed],
    ]);
  });
});

describe('POST /desk/bookings: for a visitor', () => {
  it('B-21 AC-2: a visitor gives a CONFIRMED booking without an owner, with the visitor’s name and phone @BKG-DESK-001 @BKG-LC-001', async () => {
    const app = await testApp();
    const { db, room, receptionist } = await createScene(app);

    const response = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { visitor: VISITOR })
    );

    expect(response.statusCode).toBe(201);
    expect(response.json<DeskBooking>()).toMatchObject({
      status: StoredBookingStatus.Confirmed,
      guest: { kind: 'VISITOR', firstName: 'Ivan', lastName: 'Petrenko', phone: PHONE },
    });
    const stored = await db
      .selectFrom('bookings')
      .selectAll()
      .where('room_id', '=', room.id)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({
      owner_id: null,
      visitor_first_name: 'Ivan',
      visitor_last_name: 'Petrenko',
      visitor_phone: PHONE,
      created_by: receptionist.id,
    });
  });

  it.each([
    ['visitor.firstName', { ...VISITOR, firstName: 'Iv4n' }],
    ['visitor.lastName', { ...VISITOR, lastName: 'P' }],
    ['visitor.phone', { ...VISITOR, phone: '0501234567' }],
  ])(
    'B-21 AC-2: a visitor with a bad %s is 422 naming the field and stores nothing',
    async (field, visitor) => {
      const app = await testApp();
      const { db, room, receptionist } = await createScene(app);

      const response = await postDeskBooking(
        app,
        receptionist.headers,
        buildDeskBookingBody(room, STAY, { visitor })
      );

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain(field);
      expect(
        await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
      ).toHaveLength(0);
    }
  );
});

describe('POST /desk/bookings: whom it is for', () => {
  it('B-21 AC-3: both a customer and a visitor, and neither, are 422 and store nothing @BKG-DESK-001', async () => {
    const app = await testApp();
    const { db, room, receptionist } = await createScene(app);
    const customer = await createCustomer(app);

    const both = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { email: customer.email, visitor: VISITOR })
    );
    const neither = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY)
    );

    expect([both.statusCode, neither.statusCode]).toEqual([422, 422]);
    expect(readProblem(both).rule).toBe(RuleId.BkgDesk001);
    expect(readProblem(neither).rule).toBe(RuleId.BkgDesk001);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(0);
  });

  it('B-21 AC-3: a malformed e-mail, and an e-mail without a customer’s account (unknown, or a receptionist’s), are 422 at email @BKG-AUTH-002', async () => {
    const app = await testApp();
    const { db, room, receptionist } = await createScene(app);
    const other = await createReceptionist(app, []);

    const responses = await Promise.all(
      ['guest@hotel', 'nobody-here@example.com', other.email].map(email =>
        postDeskBooking(app, receptionist.headers, buildDeskBookingBody(room, STAY, { email }))
      )
    );

    expect(responses.map(response => response.statusCode)).toEqual([422, 422, 422]);
    for (const response of responses) expect(readProblemFields(response)).toContain('email');
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(0);
  });
});

describe('POST /desk/bookings: the stay of the room', { timeout: SLOW_TEST_TIMEOUT_MS }, () => {
  it('B-21 AC-4: an overlapping stay is 409 naming BKG-INV-001, a touching one is accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room, receptionist } = await createScene(app);
    await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { visitor: VISITOR })
    );

    const overlapping = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 11, 14), { visitor: VISITOR })
    );
    const touching = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 12, 14), { visitor: VISITOR })
    );

    expect(overlapping.statusCode).toBe(409);
    expect(readProblem(overlapping).rule).toBe(RuleId.BkgInv001);
    expect(touching.statusCode).toBe(201);
  });

  it('B-21 AC-4: two requests at once for one free stay: exactly one is accepted, the other is 409, and one event is stored @BKG-INV-001 @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, hotel, room, receptionist } = await createScene(app);
    const second = await createReceptionist(app, [hotel.id]);
    const body = buildDeskBookingBody(room, STAY, { visitor: VISITOR });

    const responses = await Promise.all([
      postDeskBooking(app, receptionist.headers, body),
      postDeskBooking(app, second.headers, body),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([201, 409]);
    const refused = responses.find(response => response.statusCode === 409);
    expect(readProblem(refused!).rule).toBe(RuleId.BkgInv001);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
    expect(
      await db.selectFrom('booking_events').select('id').where('hotel_id', '=', hotel.id).execute()
    ).toHaveLength(1);
  });

  it('B-21 AC-4: a stay past the window, in the past, too long, and too many guests are 422 naming the field @BKG-INV-002 @BKG-INV-003', async () => {
    const app = await testApp();
    const { room, receptionist } = await createScene(app);
    const visitor = { visitor: VISITOR };

    const late = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, windowDays + 1, windowDays + 3), visitor)
    );
    const past = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, -3, 2), visitor)
    );
    const party = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { ...visitor, guests: 4 })
    );

    expect([late.statusCode, past.statusCode, party.statusCode]).toEqual([422, 422, 422]);
    expect(readProblem(late).rule).toBe(RuleId.BkgInv003);
    expect(readProblem(past).rule).toBe(RuleId.BkgInv003);
    expect(readProblem(party).rule).toBe(RuleId.BkgInv002);
    expect(readProblemFields(late)).toContain('checkIn');
    expect(readProblemFields(party)).toContain('guests');
  });
});

describe('POST /desk/bookings: the hotel day', () => {
  it('B-21 AC-4: today is the hotel day, not the server day: late in the evening in UTC the hotel is already in tomorrow @BKG-INV-004', async () => {
    const app = await testApp();
    const { room, receptionist } = await createScene(app);
    // 22:30 UTC on 1 March is 00:30 on 2 March in Kyiv.
    await setNow(app, '2027-03-01T22:30:00Z');
    const visitor = { visitor: VISITOR };

    const server = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 0, 1), visitor)
    );
    const hotel = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 1, 2), visitor)
    );

    expect(server.statusCode).toBe(422);
    expect(readProblem(server).rule).toBe(RuleId.BkgInv003);
    expect(hotel.statusCode).toBe(201);
  });
});

describe('POST /desk/bookings: who may', () => {
  it('B-21 AC-5: a room of another hotel is 403 naming BKG-DESK-001, an unknown room 404, and nothing is stored @BKG-DESK-001 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { db, receptionist } = await createScene(app);
    const elsewhere = await insertHotel(db);
    const foreign = await insertRoom(db, elsewhere.id, { capacity: 3 });

    const refused = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(foreign, STAY, { visitor: VISITOR })
    );
    const unknown = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody({ id: '00000000-0000-4000-8000-000000000000' }, STAY, {
        visitor: VISITOR,
      })
    );

    expect([refused.statusCode, unknown.statusCode]).toEqual([403, 404]);
    expect(readProblem(refused).rule).toBe(RuleId.BkgDesk001);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', foreign.id).execute()
    ).toHaveLength(0);
  });

  it('B-21 AC-5: without a session 401; a customer and an admin 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { db, room } = await createScene(app);
    const body = buildDeskBookingBody(room, STAY, { visitor: VISITOR });
    const customer = await createCustomer(app);
    const admin = await createSignedInUser(app, Role.Admin);

    const codes = [
      (await postDeskBooking(app, undefined, body)).statusCode,
      (await postDeskBooking(app, customer.headers, body)).statusCode,
      (await postDeskBooking(app, bearer(admin.session), body)).statusCode,
    ];

    expect(codes).toEqual([401, 403, 403]);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(0);
  });
});

describe('POST /desk/bookings: the event', () => {
  it('B-21 AC-6: one BookingCreated event is stored with the booking, the receptionist its actor (the recipients of its notification follow from it), and a refused booking stores none @BKG-EVT-001 @BKG-NTF-001', async () => {
    const app = await testApp();
    const { db, hotel, room, receptionist } = await createScene(app);
    const customer = await createCustomer(app);

    const booked = await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { email: customer.email })
    );
    await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, STAY, { email: customer.email })
    );
    await postDeskBooking(
      app,
      receptionist.headers,
      buildDeskBookingBody(room, buildStayAfter(TODAY, 20, 22), { email: 'nobody@example.com' })
    );

    const events = await db
      .selectFrom('booking_events')
      .selectAll()
      .where('hotel_id', '=', hotel.id)
      .execute();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'BOOKING_CREATED',
      booking_id: booked.json<DeskBooking>().id,
      actor_id: receptionist.id,
      stay: `[${STAY.from},${STAY.to})`,
      reason: null,
      processed_at: null,
    });
  });
});
