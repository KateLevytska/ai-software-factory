// B-16 AC-1 … AC-7: PUT /bookings/{id}, the choices of its form and POST /bookings/{id}/cancel — the
// customer changes or cancels their own booking until the change window closes (UC-9, UC-10).
// "Today" of the tests is TODAY (2027-03-01); the hotels check guests in at 14:00 Europe/Kyiv (UTC+2).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import type { HotelOptionPage, RoomOfferPage } from '../../../src/core/offer-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { Booking } from '../../../src/features/bookings/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
  TODAY,
} from '../../support/app.ts';
import {
  buildBookingBody,
  buildStayAfter,
  cancelBookingAs,
  ChoiceKind,
  createCustomer,
  getBooking,
  getChoices,
  listBookings,
  PHONE,
  postBooking,
  putBooking,
} from '../../support/bookings.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { buildTestBooking, makeTestBooking, setNow } from '../../support/stays.ts';

const { changeWindowHours, windowDays } = PRODUCT_CONFIG.domain.stay;
const MS_PER_HOUR = 3_600_000;
const CHECK_IN_UTC = '12:00:00Z';
const STAY = buildStayAfter(TODAY, 9, 12);
const OTHER_STAY = buildStayAfter(TODAY, 20, 23);
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

type App = Awaited<ReturnType<typeof testApp>>;

/** Two rooms of the capacity 3 in one hotel, and a customer with a booking of the first in `STAY`. */
async function createScene(app: App, status = StoredBookingStatus.Requested) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '100.00' });
  const spare = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '150.00' });
  const customer = await createCustomer(app, { phone: PHONE });
  const made = await makeTestBooking(
    app,
    buildTestBooking(
      { roomId: room.id, customerId: customer.id, checkIn: STAY.from, checkOut: STAY.to },
      {
        status,
        guests: 2,
        ...(status === StoredBookingStatus.Rejected ? { rejectionReason: 'No room.' } : {}),
      }
    )
  );
  return { db, hotel, room, spare, customer, bookingId: made.id };
}

const countEvents = async (db: ReturnType<typeof openTestDb>, bookingId: string) =>
  (
    await db
      .selectFrom('booking_events')
      .select('type')
      .where('booking_id', '=', bookingId)
      .execute()
  ).map(event => event.type);

describe('PUT /bookings/{id}: the booking moves and waits for the hotel again', () => {
  it.each([StoredBookingStatus.Confirmed, StoredBookingStatus.NeedsCall])(
    'B-16 AC-1: a %s booking changed to another room, dates and guests is saved and REQUESTED; its former stay is offered to others @BKG-LC-001 @BKG-LC-002 @BKG-INV-001',
    async status => {
      const app = await testApp();
      const { room, spare, customer, bookingId } = await createScene(app, status);
      const other = await createCustomer(app, { phone: PHONE });

      const response = await putBooking(app, customer.headers, {
        bookingId: bookingId,
        body: buildBookingBody(spare, OTHER_STAY, { guests: 3 }),
      });

      expect(response.statusCode).toBe(200);
      expect(response.json<Booking>()).toMatchObject({
        id: bookingId,
        status: 'REQUESTED',
        room: { id: spare.id },
        checkIn: OTHER_STAY.from,
        checkOut: OTHER_STAY.to,
        guests: 3,
        nights: 3,
        price: { amount: 450 },
      });
      const former = await postBooking(app, other.headers, buildBookingBody(room, STAY));
      expect(former.statusCode).toBe(201);
    }
  );

  it('B-16 AC-2: dates that overlap only the booking’s own stay are accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room, customer, bookingId } = await createScene(app);
    const shifted = buildStayAfter(TODAY, 10, 13);

    const response = await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody(room, shifted),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<Booking>()).toMatchObject({ checkIn: shifted.from, checkOut: shifted.to });
  });

  it('B-16 AC-2: a room another booking holds is 409 naming BKG-INV-001 and the booking is unchanged @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, spare, customer, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    await postBooking(app, other.headers, buildBookingBody(spare, OTHER_STAY));

    const response = await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody(spare, OTHER_STAY),
    });

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgInv001);
    const kept = (await getBooking(app, customer.headers, bookingId)).json<Booking>();
    expect(kept).toMatchObject({ checkIn: STAY.from, checkOut: STAY.to });
    expect(await countEvents(db, bookingId)).toEqual([]);
  });

  it.each([
    ['checkIn', buildStayAfter(TODAY, -1, 2), {}],
    ['checkIn', buildStayAfter(TODAY, windowDays + 1, windowDays + 3), {}],
    ['checkOut', buildStayAfter(TODAY, 9, 9), {}],
    ['guests', STAY, { guests: 4 }],
    ['guests', STAY, { guests: 0 }],
  ])(
    'B-16 AC-2: a stay or party outside the rules is 422 at %s @BKG-INV-002 @BKG-INV-003',
    async (field, stay, overrides) => {
      const app = await testApp();
      const { room, customer, bookingId } = await createScene(app);

      const response = await putBooking(app, customer.headers, {
        bookingId: bookingId,
        body: buildBookingBody(room, stay, overrides),
      });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain(field);
    }
  );

  it('B-16 AC-2: "today" of a change is the hotel’s own day: at 23:30 UTC Kyiv is already tomorrow @BKG-INV-004 @BKG-INV-003', async () => {
    const app = await testApp();
    const { room, customer, bookingId } = await createScene(app);
    await setNow(app, `${TODAY}T23:30:00Z`);

    const response = await putBooking(app, customer.headers, {
      bookingId,
      body: buildBookingBody(room, buildStayAfter(TODAY, 0, 2)),
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toContain('checkIn');
  });

  it('B-16 AC-2: an unknown room is 404 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { customer, bookingId } = await createScene(app);

    const response = await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody({ id: UNKNOWN_ID }, STAY),
    });

    expect(response.statusCode).toBe(404);
  });

  it('B-16 AC-7: one BookingChanged event of the new hotel is stored with the change @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, spare, customer, bookingId } = await createScene(app);

    await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody(spare, OTHER_STAY),
    });

    const events = await db
      .selectFrom('booking_events')
      .selectAll()
      .where('booking_id', '=', bookingId)
      .execute();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      type: 'BOOKING_CHANGED',
      actor_id: customer.id,
      stay: `[${OTHER_STAY.from},${OTHER_STAY.to})`,
      processed_at: null,
    });
  });

  it('B-16 AC-2: two bookings changed to the same free stay at once: one is accepted, the other 409, none a 500 @BKG-INV-001', async () => {
    const app = await testApp();
    const first = await createScene(app);
    const second = await createCustomer(app, { phone: PHONE });
    const secondBooking = await makeTestBooking(
      app,
      buildTestBooking({
        roomId: first.room.id,
        customerId: second.id,
        checkIn: buildStayAfter(TODAY, 40, 42).from,
        checkOut: buildStayAfter(TODAY, 40, 42).to,
      })
    );

    const responses = await Promise.all([
      putBooking(app, first.customer.headers, {
        bookingId: first.bookingId,
        body: buildBookingBody(first.spare, OTHER_STAY),
      }),
      putBooking(app, second.headers, {
        bookingId: secondBooking.id,
        body: buildBookingBody(first.spare, OTHER_STAY),
      }),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([200, 409]);
    const refused = responses.find(response => response.statusCode === 409);
    expect(readProblem(refused!).rule).toBe(RuleId.BkgInv001);
    expect(
      await first.db
        .selectFrom('bookings')
        .select('id')
        .where('room_id', '=', first.spare.id)
        .execute()
    ).toHaveLength(1);
  });

  it('B-16 AC-2: a change and a new booking of the same free stay at once: exactly one wins @BKG-INV-001', async () => {
    const app = await testApp();
    const { spare, customer, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });

    const responses = await Promise.all([
      putBooking(app, customer.headers, {
        bookingId: bookingId,
        body: buildBookingBody(spare, OTHER_STAY),
      }),
      postBooking(app, other.headers, buildBookingBody(spare, OTHER_STAY)),
    ]);

    const codes = responses.map(response => response.statusCode);
    expect(codes.filter(code => code === 409)).toHaveLength(1);
    expect(codes.filter(code => code === 200 || code === 201)).toHaveLength(1);
  });
});

describe('the form of a change offers what is free', () => {
  it('B-16 AC-3: the hotels of the city with a free room, by name then id, the booking’s own stay left out @BKG-INV-001 @BKG-INV-002 @BKG-INV-003', async () => {
    const app = await testApp();
    const { db, hotel, customer, bookingId } = await createScene(app);
    const city = `QA City ${bookingId}`;
    await db.updateTable('hotels').set({ city }).where('id', '=', hotel.id).execute();
    const free = await insertHotel(db, { city, name: `QA A ${bookingId}` });
    await insertRoom(db, free.id, { capacity: 3 });
    const small = await insertHotel(db, { city, name: `QA B ${bookingId}` });
    await insertRoom(db, small.id, { capacity: 1 });
    const taken = await insertHotel(db, { city, name: `QA C ${bookingId}` });
    const takenRoom = await insertRoom(db, taken.id, { capacity: 3 });
    const other = await createCustomer(app, { phone: PHONE });
    await postBooking(app, other.headers, buildBookingBody(takenRoom, STAY));

    const response = await getChoices(app, customer.headers, {
      bookingId,
      kind: ChoiceKind.Hotels,
      query: { city, checkIn: STAY.from, checkOut: STAY.to, guests: 2 },
    });

    expect(response.statusCode).toBe(200);
    const page = response.json<HotelOptionPage>();
    expect(page.items.map(option => option.id)).toEqual([free.id, hotel.id]);
    expect(page.total).toBe(2);
    expect(page.items[0]).toMatchObject({ city, timeZone: 'Europe/Kyiv' });
  });

  it('B-16 AC-3: the rooms of the hotel free for the stay include the booking’s own room and leave out one another booking holds @BKG-INV-001', async () => {
    const app = await testApp();
    const { hotel, room, spare, customer, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    await postBooking(app, other.headers, buildBookingBody(spare, STAY));

    const response = await getChoices(app, customer.headers, {
      bookingId,
      kind: ChoiceKind.Rooms,
      query: { hotelId: hotel.id, checkIn: STAY.from, checkOut: STAY.to, guests: 2 },
    });

    expect(response.statusCode).toBe(200);
    const page = response.json<RoomOfferPage>();
    expect(page.items.map(offer => offer.id)).toEqual([room.id]);
    expect(page.items[0]).toMatchObject({ nights: 3, total: { amount: 300 } });
  });

  it('B-16 AC-3: an unknown hotel is 404 and an invalid stay is 422 @BKG-INV-003', async () => {
    const app = await testApp();
    const { hotel, customer, bookingId } = await createScene(app);
    const stay = { checkIn: STAY.from, checkOut: STAY.to, guests: 2 };

    const unknown = await getChoices(app, customer.headers, {
      bookingId,
      kind: ChoiceKind.Rooms,
      query: { hotelId: UNKNOWN_ID, ...stay },
    });
    const past = await getChoices(app, customer.headers, {
      bookingId,
      kind: ChoiceKind.Rooms,
      query: { hotelId: hotel.id, ...stay, checkIn: buildStayAfter(TODAY, -2, 1).from },
    });
    const hotelsPast = await getChoices(app, customer.headers, {
      bookingId,
      kind: ChoiceKind.Hotels,
      query: { city: hotel.city, ...stay, checkIn: buildStayAfter(TODAY, -2, 1).from },
    });

    expect(unknown.statusCode).toBe(404);
    expect(past.statusCode).toBe(422);
    expect(hotelsPast.statusCode).toBe(422);
  });

  it('B-16 AC-6: another customer’s booking, no session and the staff get no choices @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { hotel, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    const receptionist = await createSignedInUser(app, Role.Receptionist);
    const request = {
      bookingId,
      kind: ChoiceKind.Rooms,
      query: { hotelId: hotel.id, checkIn: STAY.from, checkOut: STAY.to, guests: 2 },
    };

    const statuses = [
      (await getChoices(app, other.headers, request)).statusCode,
      (await getChoices(app, undefined, request)).statusCode,
      (await getChoices(app, bearer(receptionist.session), request)).statusCode,
    ];

    expect(statuses).toEqual([404, 401, 403]);
  });
});

describe('POST /bookings/{id}/cancel: the booking is cancelled and its stay is free', () => {
  it('B-16 AC-4: the booking is CANCELLED, listed in the cancelled tab and its stay is offered again @BKG-LC-001 @BKG-INV-001', async () => {
    const app = await testApp();
    const { room, customer, bookingId } = await createScene(app, StoredBookingStatus.Confirmed);
    const other = await createCustomer(app, { phone: PHONE });

    const response = await cancelBookingAs(app, customer.headers, bookingId);

    expect(response.statusCode).toBe(200);
    expect(response.json<Booking>()).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
      canChange: false,
      canCancel: false,
    });
    const tab = (await listBookings(app, customer.headers, { tab: 'cancelled' })).json<{
      items: Booking[];
    }>();
    expect(tab.items.map(booking => booking.id)).toContain(bookingId);
    expect((await postBooking(app, other.headers, buildBookingBody(room, STAY))).statusCode).toBe(
      201
    );
  });

  it('B-16 AC-7: one BookingCancelled event is stored with the cancellation; cancelling again stores none @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, customer, bookingId } = await createScene(app);

    await cancelBookingAs(app, customer.headers, bookingId);
    const again = await cancelBookingAs(app, customer.headers, bookingId);

    expect(again.statusCode).toBe(409);
    expect(await countEvents(db, bookingId)).toEqual(['BOOKING_CANCELLED']);
  });

  it('B-16 AC-7: a change and a cancellation at once leave a CANCELLED booking and an event for each success @BKG-LC-001 @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, spare, customer, bookingId } = await createScene(app);

    const [changed, cancelled] = await Promise.all([
      putBooking(app, customer.headers, {
        bookingId: bookingId,
        body: buildBookingBody(spare, OTHER_STAY),
      }),
      cancelBookingAs(app, customer.headers, bookingId),
    ]);

    expect(cancelled.statusCode).toBe(200);
    expect([200, 409]).toContain(changed.statusCode);
    const kept = (await getBooking(app, customer.headers, bookingId)).json<Booking>();
    expect(kept.status).toBe('CANCELLED');
    expect((await countEvents(db, bookingId)).sort()).toEqual(
      changed.statusCode === 200 ? ['BOOKING_CANCELLED', 'BOOKING_CHANGED'] : ['BOOKING_CANCELLED']
    );
  });
});

describe('the window and the states of a change and a cancellation', () => {
  it('B-16 AC-5: inside the window before check-in change and cancel are 409 naming BKG-LC-002 and change nothing @BKG-LC-002', async () => {
    const app = await testApp();
    const { db, room, spare, customer, bookingId } = await createScene(app);
    const lastMoment = Date.parse(`${STAY.from}T${CHECK_IN_UTC}`) - changeWindowHours * MS_PER_HOUR;
    await setNow(app, new Date(lastMoment + 1000).toISOString());

    const change = await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody(spare, STAY),
    });
    const cancel = await cancelBookingAs(app, customer.headers, bookingId);

    expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
    expect([readProblem(change).rule, readProblem(cancel).rule]).toEqual([
      RuleId.BkgLc002,
      RuleId.BkgLc002,
    ]);
    const kept = (await getBooking(app, customer.headers, bookingId)).json<Booking>();
    expect(kept).toMatchObject({ status: 'REQUESTED', room: { id: room.id } });
    expect(await countEvents(db, bookingId)).toEqual([]);
  });

  it('B-16 AC-5: at the last moment of the window a cancellation is accepted @BKG-LC-002', async () => {
    const app = await testApp();
    const { customer, bookingId } = await createScene(app);
    const lastMoment = Date.parse(`${STAY.from}T${CHECK_IN_UTC}`) - changeWindowHours * MS_PER_HOUR;
    await setNow(app, new Date(lastMoment).toISOString());

    const response = await cancelBookingAs(app, customer.headers, bookingId);

    expect(response.statusCode).toBe(200);
  });

  it.each([StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled])(
    'B-16 AC-5: a %s booking cannot be changed or cancelled: 409 naming BKG-LC-002 @BKG-LC-002 @BKG-LC-001',
    async status => {
      const app = await testApp();
      const { db, room, customer, bookingId } = await createScene(app, status);
      const body = buildBookingBody(room, OTHER_STAY);

      const change = await putBooking(app, customer.headers, { bookingId: bookingId, body: body });
      const cancel = await cancelBookingAs(app, customer.headers, bookingId);

      expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
      expect(readProblem(change).rule).toBe(RuleId.BkgLc002);
      expect(readProblem(cancel).rule).toBe(RuleId.BkgLc002);
      expect((await getBooking(app, customer.headers, bookingId)).json<Booking>().status).toBe(
        status
      );
      expect(await countEvents(db, bookingId)).toEqual([]);
    }
  );

  it('B-16 AC-5: a CONFIRMED booking in progress cannot be changed or cancelled @BKG-LC-002', async () => {
    const app = await testApp();
    const { customer, room, bookingId } = await createScene(app, StoredBookingStatus.Confirmed);
    await setNow(app, `${STAY.from}T13:00:00Z`);

    const change = await putBooking(app, customer.headers, {
      bookingId: bookingId,
      body: buildBookingBody(room, OTHER_STAY),
    });
    const cancel = await cancelBookingAs(app, customer.headers, bookingId);

    expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
  });
});

describe('whose booking it is', () => {
  it('B-16 AC-6: another customer’s booking is 404 and unchanged; no session is 401; staff are 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { room, customer, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    const receptionist = await createSignedInUser(app, Role.Receptionist);
    const admin = await createSignedInUser(app, Role.Admin);
    const body = buildBookingBody(room, OTHER_STAY);

    const statuses = [
      (await putBooking(app, other.headers, { bookingId: bookingId, body: body })).statusCode,
      (await cancelBookingAs(app, other.headers, bookingId)).statusCode,
      (await putBooking(app, undefined, { bookingId: bookingId, body: body })).statusCode,
      (await cancelBookingAs(app, undefined, bookingId)).statusCode,
      (await putBooking(app, bearer(receptionist.session), { bookingId: bookingId, body: body }))
        .statusCode,
      (await cancelBookingAs(app, bearer(admin.session), bookingId)).statusCode,
      (await cancelBookingAs(app, other.headers, 'not-an-id')).statusCode,
    ];

    expect(statuses).toEqual([404, 404, 401, 401, 403, 403, 404]);
    expect((await getBooking(app, customer.headers, bookingId)).json<Booking>()).toMatchObject({
      status: 'REQUESTED',
      checkIn: STAY.from,
    });
  });

  it('B-16 AC-6: the browser may send the change and the cancellation (CORS preflight) @BKG-AUTH-001', async () => {
    const app = await testApp();
    const origin = app.deps.config.corsOrigin;
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: `/bookings/${UNKNOWN_ID}`,
      headers: {
        origin,
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(preflight.headers['access-control-allow-methods']).toContain('PUT');
  });
});
