// B-20 AC-1 … AC-6: the receptionist changes a booking of their hotel, reads the rooms free for it and
// cancels it by the customer's rules; the hotel stays and the state is kept (UC-17).
// "Today" of the tests is TODAY (2027-03-01); the hotels check guests in at 14:00 Europe/Kyiv (UTC+2).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import type { RoomOfferPage } from '../../../src/core/offer-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { DeskBooking } from '../../../src/features/desk/schemas.ts';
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
  createCustomer,
  getBooking,
  PHONE,
  postBooking,
} from '../../support/bookings.ts';
import {
  cancelDeskBookingAs,
  createReceptionist,
  getDeskBooking,
  getDeskRooms,
  putDeskBooking,
} from '../../support/desk.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { buildTestBooking, makeTestBooking, setNow } from '../../support/stays.ts';

const { changeWindowHours, windowDays } = PRODUCT_CONFIG.domain.stay;
const MS_PER_HOUR = 3_600_000;
const CHECK_IN_UTC = '12:00:00Z';
const STAY = buildStayAfter(TODAY, 9, 12);
const OTHER_STAY = buildStayAfter(TODAY, 20, 23);
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

type App = Awaited<ReturnType<typeof testApp>>;

/**
 * A hotel with two rooms of the capacity 3 and a receptionist who serves it and a second hotel, and a
 * customer's booking of the first room in `STAY`.
 */
async function createScene(app: App, status = StoredBookingStatus.Confirmed) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const servedElsewhere = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '100.00' });
  const spare = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '150.00' });
  const elsewhere = await insertRoom(db, servedElsewhere.id, { capacity: 3 });
  const receptionist = await createReceptionist(app, [hotel.id, servedElsewhere.id]);
  const customer = await createCustomer(app, { phone: PHONE });
  const made = await makeTestBooking(
    app,
    buildTestBooking(
      { roomId: room.id, customerId: customer.id, checkIn: STAY.from, checkOut: STAY.to },
      { status, guests: 2 }
    )
  );
  return { db, hotel, room, spare, elsewhere, receptionist, customer, bookingId: made.id };
}

const listEvents = async (db: ReturnType<typeof openTestDb>, bookingId: string) =>
  (
    await db
      .selectFrom('booking_events')
      .select(['type', 'actor_id'])
      .where('booking_id', '=', bookingId)
      .execute()
  ).sort((first, second) => first.type.localeCompare(second.type));

describe('PUT /desk/bookings/{id}: the booking moves and keeps its state', () => {
  it.each([StoredBookingStatus.Confirmed, StoredBookingStatus.NeedsCall])(
    'B-20 AC-1: a %s booking changed to another room, dates and guests is saved in the same state @BKG-LC-001 @BKG-LC-002 @BKG-INV-001',
    async status => {
      const app = await testApp();
      const { room, spare, receptionist, customer, bookingId } = await createScene(app, status);
      const other = await createCustomer(app, { phone: PHONE });

      const response = await putDeskBooking(app, receptionist.headers, {
        bookingId,
        body: buildBookingBody(spare, OTHER_STAY, { guests: 3 }),
      });

      expect(response.statusCode).toBe(200);
      expect(response.json<DeskBooking>()).toMatchObject({
        id: bookingId,
        status,
        room: { id: spare.id },
        checkIn: OTHER_STAY.from,
        checkOut: OTHER_STAY.to,
        guests: 3,
        nights: 3,
        price: { amount: 450 },
      });
      const owned = (await getBooking(app, customer.headers, bookingId)).json<{ status: string }>();
      expect(owned.status).toBe(status);
      expect((await postBooking(app, other.headers, buildBookingBody(room, STAY))).statusCode).toBe(
        201
      );
    }
  );

  it('B-20 AC-1: a REQUESTED booking is 409 naming BKG-LC-001 and nothing is written @BKG-LC-001', async () => {
    const app = await testApp();
    const { db, spare, receptionist, bookingId } = await createScene(
      app,
      StoredBookingStatus.Requested
    );

    const response = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(spare, OTHER_STAY),
    });

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgLc001);
    const kept = (await getDeskBooking(app, receptionist.headers, bookingId)).json<DeskBooking>();
    expect(kept).toMatchObject({ status: 'REQUESTED', checkIn: STAY.from });
    expect(await listEvents(db, bookingId)).toEqual([]);
  });

  it.each([
    ['another hotel the receptionist does not serve', false],
    ['another hotel the receptionist serves too', true],
  ])(
    'B-20 AC-2: a room of %s is 403 naming BKG-DESK-001 and the booking is unchanged @BKG-DESK-001 @BKG-AUTH-001',
    async (_name, served) => {
      const app = await testApp();
      const scene = await createScene(app);
      const unserved = await insertRoom(scene.db, (await insertHotel(scene.db)).id, {
        capacity: 3,
      });
      const target = served ? scene.elsewhere : unserved;

      const response = await putDeskBooking(app, scene.receptionist.headers, {
        bookingId: scene.bookingId,
        body: buildBookingBody(target, OTHER_STAY),
      });

      expect(response.statusCode).toBe(403);
      expect(readProblem(response).rule).toBe(RuleId.BkgDesk001);
      const kept = (
        await getDeskBooking(app, scene.receptionist.headers, scene.bookingId)
      ).json<DeskBooking>();
      expect(kept).toMatchObject({ room: { id: scene.room.id }, checkIn: STAY.from });
      expect(await listEvents(scene.db, scene.bookingId)).toEqual([]);
    }
  );

  it('B-20 AC-2: a room another booking holds is 409 naming BKG-INV-001 and the booking is unchanged @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, spare, receptionist, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    await postBooking(app, other.headers, buildBookingBody(spare, OTHER_STAY));

    const response = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(spare, OTHER_STAY),
    });

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgInv001);
    expect(
      (await getDeskBooking(app, receptionist.headers, bookingId)).json<DeskBooking>()
    ).toMatchObject({ checkIn: STAY.from, checkOut: STAY.to });
    expect(await listEvents(db, bookingId)).toEqual([]);
  });

  it('B-20 AC-2: dates that overlap only the booking’s own stay are accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room, receptionist, bookingId } = await createScene(app);
    const shifted = buildStayAfter(TODAY, 10, 13);

    const response = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(room, shifted),
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<DeskBooking>()).toMatchObject({
      checkIn: shifted.from,
      checkOut: shifted.to,
    });
  });

  it.each([
    ['checkIn', buildStayAfter(TODAY, -1, 2), {}],
    ['checkIn', buildStayAfter(TODAY, windowDays + 1, windowDays + 3), {}],
    ['checkOut', buildStayAfter(TODAY, 9, 9), {}],
    ['guests', STAY, { guests: 4 }],
    ['guests', STAY, { guests: 0 }],
  ])(
    'B-20 AC-2: a stay or party outside the rules is 422 at %s @BKG-INV-002 @BKG-INV-003',
    async (field, stay, overrides) => {
      const app = await testApp();
      const { room, receptionist, bookingId } = await createScene(app);

      const response = await putDeskBooking(app, receptionist.headers, {
        bookingId,
        body: buildBookingBody(room, stay, overrides),
      });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain(field);
    }
  );

  it('B-20 AC-2: "today" of a change is the hotel’s own day: at 23:30 UTC Kyiv is already tomorrow @BKG-INV-004 @BKG-INV-003', async () => {
    const app = await testApp();
    const { room, receptionist, bookingId } = await createScene(app);
    await setNow(app, `${TODAY}T23:30:00Z`);

    const response = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(room, buildStayAfter(TODAY, 0, 2)),
    });

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toContain('checkIn');
  });

  it('B-20 AC-2: an unknown room is 404 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { receptionist, bookingId } = await createScene(app);

    const response = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody({ id: UNKNOWN_ID }, STAY),
    });

    expect(response.statusCode).toBe(404);
  });

  it('B-20 AC-6: one BookingChanged event of the receptionist is stored with the change and none with a refusal @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, spare, receptionist, bookingId } = await createScene(app);

    await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(spare, STAY, { guests: 9 }),
    });
    expect(await listEvents(db, bookingId)).toEqual([]);
    await putDeskBooking(app, receptionist.headers, {
      bookingId,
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
      actor_id: receptionist.id,
      hotel_id: spare.hotel_id,
      stay: `[${OTHER_STAY.from},${OTHER_STAY.to})`,
      processed_at: null,
    });
  });

  it('B-20 AC-2: two bookings changed to the same free stay at once: one is accepted, the other 409, none a 500 @BKG-INV-001', async () => {
    const app = await testApp();
    const first = await createScene(app);
    const second = await createCustomer(app, { phone: PHONE });
    const secondStay = buildStayAfter(TODAY, 40, 42);
    const secondBooking = await makeTestBooking(
      app,
      buildTestBooking(
        {
          roomId: first.room.id,
          customerId: second.id,
          checkIn: secondStay.from,
          checkOut: secondStay.to,
        },
        { status: StoredBookingStatus.Confirmed }
      )
    );

    const responses = await Promise.all([
      putDeskBooking(app, first.receptionist.headers, {
        bookingId: first.bookingId,
        body: buildBookingBody(first.spare, OTHER_STAY),
      }),
      putDeskBooking(app, first.receptionist.headers, {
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

  it('B-20 AC-2: a change and a customer’s new booking of the same free stay at once: exactly one wins @BKG-INV-001', async () => {
    const app = await testApp();
    const { spare, receptionist, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });

    const responses = await Promise.all([
      putDeskBooking(app, receptionist.headers, {
        bookingId,
        body: buildBookingBody(spare, OTHER_STAY),
      }),
      postBooking(app, other.headers, buildBookingBody(spare, OTHER_STAY)),
    ]);

    const codes = responses.map(response => response.statusCode);
    expect(codes.filter(code => code === 409)).toHaveLength(1);
    expect(codes.filter(code => code === 200 || code === 201)).toHaveLength(1);
  });
});

describe('GET /desk/bookings/{id}/available-rooms: the rooms free for the booking’s change', () => {
  it('B-20 AC-3: the booking’s own hotel’s rooms free for the stay, its own room included and a taken one and another hotel’s left out @BKG-INV-001 @BKG-INV-002 @BKG-DESK-001', async () => {
    const app = await testApp();
    const { room, spare, elsewhere, receptionist, bookingId } = await createScene(app);
    const other = await createCustomer(app, { phone: PHONE });
    await postBooking(app, other.headers, buildBookingBody(spare, STAY));

    const response = await getDeskRooms(app, receptionist.headers, {
      bookingId,
      query: { checkIn: STAY.from, checkOut: STAY.to, guests: 2 },
    });

    expect(response.statusCode).toBe(200);
    const page = response.json<RoomOfferPage>();
    expect(page.items.map(offer => offer.id)).toEqual([room.id]);
    expect(page.items.map(offer => offer.id)).not.toContain(elsewhere.id);
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({ nights: 3, total: { amount: 300 } });
  });

  it('B-20 AC-3: rooms that do not hold the party are left out @BKG-INV-002', async () => {
    const app = await testApp();
    const { receptionist, bookingId } = await createScene(app);

    const response = await getDeskRooms(app, receptionist.headers, {
      bookingId,
      query: { checkIn: STAY.from, checkOut: STAY.to, guests: 4 },
    });

    expect(response.json<RoomOfferPage>().items).toEqual([]);
  });

  it('B-20 AC-3: an invalid stay is 422 and reading changes nothing @BKG-INV-003', async () => {
    const app = await testApp();
    const { db, receptionist, bookingId } = await createScene(app);

    const past = await getDeskRooms(app, receptionist.headers, {
      bookingId,
      query: { checkIn: buildStayAfter(TODAY, -2, 1).from, checkOut: STAY.to, guests: 2 },
    });

    expect(past.statusCode).toBe(422);
    expect(await listEvents(db, bookingId)).toEqual([]);
  });
});

describe('POST /desk/bookings/{id}/cancel: the booking is cancelled and its stay is offered again', () => {
  it.each([StoredBookingStatus.Confirmed, StoredBookingStatus.NeedsCall])(
    'B-20 AC-4: a %s booking is CANCELLED and its stay is offered and bookable again @BKG-LC-001 @BKG-INV-001',
    async status => {
      const app = await testApp();
      const { room, receptionist, customer, bookingId } = await createScene(app, status);
      const other = await createCustomer(app, { phone: PHONE });

      const response = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

      expect(response.statusCode).toBe(200);
      expect(response.json<DeskBooking>()).toMatchObject({
        id: bookingId,
        status: 'CANCELLED',
        actions: [],
      });
      expect(
        (await getBooking(app, customer.headers, bookingId)).json<{ status: string }>().status
      ).toBe('CANCELLED');
      expect((await postBooking(app, other.headers, buildBookingBody(room, STAY))).statusCode).toBe(
        201
      );
    }
  );

  it('B-20 AC-6: one BookingCancelled event of the receptionist is stored; cancelling again is 409 and stores none @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, receptionist, bookingId } = await createScene(app);

    await cancelDeskBookingAs(app, receptionist.headers, bookingId);
    const again = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

    expect(again.statusCode).toBe(409);
    expect(await listEvents(db, bookingId)).toEqual([
      { type: 'BOOKING_CANCELLED', actor_id: receptionist.id },
    ]);
  });

  it('B-20 AC-6: a change and a cancellation at once leave a CANCELLED booking and an event for each success @BKG-LC-001 @BKG-EVT-001', async () => {
    const app = await testApp();
    const { db, spare, receptionist, bookingId } = await createScene(app);

    const [changed, cancelled] = await Promise.all([
      putDeskBooking(app, receptionist.headers, {
        bookingId,
        body: buildBookingBody(spare, OTHER_STAY),
      }),
      cancelDeskBookingAs(app, receptionist.headers, bookingId),
    ]);

    expect(cancelled.statusCode).toBe(200);
    expect([200, 409]).toContain(changed.statusCode);
    const kept = (await getDeskBooking(app, receptionist.headers, bookingId)).json<DeskBooking>();
    expect(kept.status).toBe('CANCELLED');
    expect((await listEvents(db, bookingId)).map(event => event.type)).toEqual(
      changed.statusCode === 200 ? ['BOOKING_CANCELLED', 'BOOKING_CHANGED'] : ['BOOKING_CANCELLED']
    );
  });
});

describe('the window and the states of a change and a cancellation', () => {
  it('B-20 AC-5: inside the window before check-in change and cancel are 409 naming BKG-LC-002 and change nothing @BKG-LC-002', async () => {
    const app = await testApp();
    const { db, room, spare, receptionist, bookingId } = await createScene(app);
    const lastMoment = Date.parse(`${STAY.from}T${CHECK_IN_UTC}`) - changeWindowHours * MS_PER_HOUR;
    await setNow(app, new Date(lastMoment + 1000).toISOString());

    const change = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(spare, STAY),
    });
    const cancel = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

    expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
    expect([readProblem(change).rule, readProblem(cancel).rule]).toEqual([
      RuleId.BkgLc002,
      RuleId.BkgLc002,
    ]);
    const kept = (await getDeskBooking(app, receptionist.headers, bookingId)).json<DeskBooking>();
    expect(kept).toMatchObject({ status: 'CONFIRMED', room: { id: room.id } });
    expect(await listEvents(db, bookingId)).toEqual([]);
  });

  it('B-20 AC-5: at the last moment of the window a change and a cancellation are accepted @BKG-LC-002', async () => {
    const app = await testApp();
    const { spare, receptionist, bookingId } = await createScene(app);
    const lastMoment = Date.parse(`${STAY.from}T${CHECK_IN_UTC}`) - changeWindowHours * MS_PER_HOUR;
    await setNow(app, new Date(lastMoment).toISOString());

    const change = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(spare, STAY),
    });
    const cancel = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

    expect([change.statusCode, cancel.statusCode]).toEqual([200, 200]);
  });

  it.each([StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled])(
    'B-20 AC-5: a %s booking cannot be changed or cancelled: 409 naming BKG-LC-002 @BKG-LC-002 @BKG-LC-001',
    async status => {
      const app = await testApp();
      const { db, room, receptionist, bookingId } = await createScene(app);
      await db
        .updateTable('bookings')
        .set({
          status,
          rejection_reason: status === StoredBookingStatus.Rejected ? 'No room.' : null,
        })
        .where('id', '=', bookingId)
        .execute();

      const change = await putDeskBooking(app, receptionist.headers, {
        bookingId,
        body: buildBookingBody(room, OTHER_STAY),
      });
      const cancel = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

      expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
      expect(readProblem(change).rule).toBe(RuleId.BkgLc002);
      expect(readProblem(cancel).rule).toBe(RuleId.BkgLc002);
      expect(await listEvents(db, bookingId)).toEqual([]);
    }
  );

  it('B-20 AC-5: a CONFIRMED booking in progress cannot be changed or cancelled @BKG-LC-002', async () => {
    const app = await testApp();
    const { room, receptionist, bookingId } = await createScene(app);
    await setNow(app, `${STAY.from}T13:00:00Z`);

    const change = await putDeskBooking(app, receptionist.headers, {
      bookingId,
      body: buildBookingBody(room, OTHER_STAY),
    });
    const cancel = await cancelDeskBookingAs(app, receptionist.headers, bookingId);

    expect([change.statusCode, cancel.statusCode]).toEqual([409, 409]);
  });
});

describe('whose booking it is and who asks', () => {
  it('B-20 AC-6: a booking of another hotel is 404 on every operation and unchanged @BKG-AUTH-001 @BKG-DESK-001', async () => {
    const app = await testApp();
    const { room, receptionist, bookingId } = await createScene(app);
    const stranger = await createReceptionist(app, [(await insertHotel(openTestDb())).id]);
    const body = buildBookingBody(room, OTHER_STAY);

    const statuses = [
      (await putDeskBooking(app, stranger.headers, { bookingId, body })).statusCode,
      (await cancelDeskBookingAs(app, stranger.headers, bookingId)).statusCode,
      (
        await getDeskRooms(app, stranger.headers, {
          bookingId,
          query: { checkIn: STAY.from, checkOut: STAY.to, guests: 2 },
        })
      ).statusCode,
      (await cancelDeskBookingAs(app, stranger.headers, 'not-an-id')).statusCode,
    ];

    expect(statuses).toEqual([404, 404, 404, 404]);
    expect(
      (await getDeskBooking(app, receptionist.headers, bookingId)).json<DeskBooking>()
    ).toMatchObject({ status: 'CONFIRMED', checkIn: STAY.from });
  });

  it('B-20 AC-6: no session is 401; a customer and an admin are 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { room, customer, bookingId } = await createScene(app);
    const admin = await createSignedInUser(app, Role.Admin);
    const body = buildBookingBody(room, OTHER_STAY);
    const query = { checkIn: STAY.from, checkOut: STAY.to, guests: 2 };

    const statuses = [
      (await putDeskBooking(app, undefined, { bookingId, body })).statusCode,
      (await cancelDeskBookingAs(app, undefined, bookingId)).statusCode,
      (await getDeskRooms(app, undefined, { bookingId, query })).statusCode,
      (await putDeskBooking(app, customer.headers, { bookingId, body })).statusCode,
      (await cancelDeskBookingAs(app, customer.headers, bookingId)).statusCode,
      (await getDeskRooms(app, customer.headers, { bookingId, query })).statusCode,
      (await putDeskBooking(app, bearer(admin.session), { bookingId, body })).statusCode,
      (await cancelDeskBookingAs(app, bearer(admin.session), bookingId)).statusCode,
      (await getDeskRooms(app, bearer(admin.session), { bookingId, query })).statusCode,
    ];

    expect(statuses).toEqual([401, 401, 401, 403, 403, 403, 403, 403, 403]);
  });

  it('B-20 AC-6: the browser may send the change (CORS preflight) @BKG-AUTH-001', async () => {
    const app = await testApp();
    const origin = app.deps.config.corsOrigin;
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: `/desk/bookings/${UNKNOWN_ID}`,
      headers: {
        origin,
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(preflight.headers['access-control-allow-origin']).toBe(origin);
    expect(preflight.headers['access-control-allow-methods']).toContain('PUT');
  });
});
