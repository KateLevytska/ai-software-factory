// B-19 (UC-16): the receptionist confirms a booking, asks for a call or rejects it with a reason; each
// answer is one state change and one event in one transaction (BKG-LC-001, BKG-EVT-001).
import { describe, expect, it } from 'vitest';
import { BookingEventType, StoredBookingStatus } from '../../../src/core/db-schema.ts';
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
  bookRoomAs,
} from '../../support/bookings.ts';
import {
  createReceptionist,
  getDeskBooking,
  postAnswer,
  seedDeskBooking,
} from '../../support/desk.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { addDays, getFreeRooms } from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;

const REASON = 'The hotel is closed for repairs.';
const { longTextMaxLength } = PRODUCT_CONFIG.fields;

/** A hotel with its receptionist and a booking of a customer in the stored state. */
async function seedDesk(app: App, status: StoredBookingStatus) {
  const hotel = await insertHotel(openTestDb());
  const receptionist = await createReceptionist(app, [hotel.id]);
  const booking = await seedDeskBooking(hotel.id, {
    from: addDays(TODAY, 5),
    to: addDays(TODAY, 8),
    status,
  });
  return { hotel, receptionist, booking };
}

const ANSWERS = ['confirm', 'request-call', 'reject'];
const REFUSED: [string, StoredBookingStatus][] = [
  ['request-call', StoredBookingStatus.Confirmed],
  ['reject', StoredBookingStatus.Confirmed],
  ['confirm', StoredBookingStatus.Confirmed],
  ['request-call', StoredBookingStatus.NeedsCall],
  ...[StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled].flatMap(
    (status): [string, StoredBookingStatus][] => ANSWERS.map(answer => [answer, status])
  ),
];

const readStored = (bookingId: string) =>
  openTestDb()
    .selectFrom('bookings')
    .select(['status', 'rejection_reason'])
    .where('id', '=', bookingId)
    .executeTakeFirstOrThrow();

const readEvents = (bookingId: string) =>
  openTestDb()
    .selectFrom('booking_events')
    .select(['type', 'reason', 'actor_id', 'hotel_id'])
    .where('booking_id', '=', bookingId)
    .execute();

describe('POST /desk/bookings/{bookingId}/confirm | request-call | reject', () => {
  it.each([
    ['confirm', StoredBookingStatus.Requested, StoredBookingStatus.Confirmed],
    ['confirm', StoredBookingStatus.NeedsCall, StoredBookingStatus.Confirmed],
    ['request-call', StoredBookingStatus.Requested, StoredBookingStatus.NeedsCall],
  ])(
    'B-19 AC-1: %s moves a %s booking to %s @BKG-LC-001 @BKG-DESK-001',
    async (answer, from, to) => {
      const app = await testApp();
      const { receptionist, booking } = await seedDesk(app, from);

      const response = await postAnswer(app, receptionist.headers, {
        bookingId: booking.id,
        answer,
      });

      expect(response.statusCode).toBe(200);
      expect(response.json<DeskBooking>().id).toBe(booking.id);
      expect((await readStored(booking.id)).status).toBe(to);
    }
  );

  it.each([StoredBookingStatus.Requested, StoredBookingStatus.NeedsCall])(
    'B-19 AC-1: reject with a reason moves a %s booking to REJECTED @BKG-LC-001',
    async from => {
      const app = await testApp();
      const { receptionist, booking } = await seedDesk(app, from);

      const response = await postAnswer(app, receptionist.headers, {
        bookingId: booking.id,
        answer: 'reject',
        body: { reason: `  ${REASON}  ` },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json<DeskBooking>().status).toBe(StoredBookingStatus.Rejected);
      expect(await readStored(booking.id)).toEqual({
        status: StoredBookingStatus.Rejected,
        rejection_reason: REASON,
      });
    }
  );

  it.each([
    ['missing', {}],
    ['empty', { reason: '' }],
    ['blank', { reason: '   ' }],
    ['too long', { reason: 'x'.repeat(longTextMaxLength + 1) }],
  ])(
    'B-19 AC-2: a %s reason is 422 at the field reason and nothing changes',
    async (_name, body) => {
      const app = await testApp();
      const { receptionist, booking } = await seedDesk(app, StoredBookingStatus.Requested);

      const response = await postAnswer(app, receptionist.headers, {
        bookingId: booking.id,
        answer: 'reject',
        body,
      });

      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain('reason');
      expect((await readStored(booking.id)).status).toBe(StoredBookingStatus.Requested);
      expect(await readEvents(booking.id)).toEqual([]);
    }
  );

  it('B-19 AC-2: a reason of the longest length is accepted', async () => {
    const app = await testApp();
    const { receptionist, booking } = await seedDesk(app, StoredBookingStatus.Requested);

    const response = await postAnswer(app, receptionist.headers, {
      bookingId: booking.id,
      answer: 'reject',
      body: { reason: 'x'.repeat(longTextMaxLength) },
    });

    expect(response.statusCode).toBe(200);
  });

  it('B-19 AC-3: after a rejection the room is offered again and the customer reads the reason @BKG-LC-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const room = await insertRoom(db, hotel.id);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const customer = await createCustomer(app, { phone: '+380501110002' });
    const stay = buildStayAfter(TODAY, 10, 13);
    const booked = await bookRoomAs(app, customer.headers, buildBookingBody(room, stay));
    const search = { checkIn: stay.from, checkOut: stay.to, guests: '1' };
    const listOfferedRooms = async () =>
      (await getFreeRooms(app, hotel.id, search))
        .json<{ items: { id: string }[] }>()
        .items.map(item => item.id);
    expect(await listOfferedRooms()).not.toContain(room.id);

    const response = await postAnswer(app, receptionist.headers, {
      bookingId: booked.id,
      answer: 'reject',
      body: { reason: REASON },
    });

    expect(response.statusCode).toBe(200);
    expect(await listOfferedRooms()).toContain(room.id);
    const seen = await getBooking(app, customer.headers, booked.id);
    expect(seen.json()).toMatchObject({
      status: StoredBookingStatus.Rejected,
      rejectionReason: REASON,
    });
  });

  it.each(REFUSED)(
    'B-19 AC-4: %s of a %s booking is 409 naming BKG-LC-001 and writes nothing @BKG-LC-001',
    async (answer, status) => {
      const app = await testApp();
      const { receptionist, booking } = await seedDesk(app, status);
      const before = await readStored(booking.id);

      const response = await postAnswer(app, receptionist.headers, {
        bookingId: booking.id,
        answer,
        ...(answer === 'reject' ? { body: { reason: REASON } } : {}),
      });

      expect(response.statusCode).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgLc001);
      expect(await readStored(booking.id)).toEqual(before);
      expect(await readEvents(booking.id)).toEqual([]);
    }
  );

  it('B-19 AC-4: a COMPLETED booking cannot be answered @BKG-LC-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, -5),
      to: addDays(TODAY, -2),
      status: StoredBookingStatus.Confirmed,
    });
    expect((await getDeskBooking(app, receptionist.headers, booking.id)).json()).toMatchObject({
      status: 'COMPLETED',
    });

    const response = await postAnswer(app, receptionist.headers, {
      bookingId: booking.id,
      answer: 'request-call',
    });

    expect(response.statusCode).toBe(409);
    expect(readProblem(response).rule).toBe(RuleId.BkgLc001);
  });

  it('B-19 AC-4: of a confirm and a reject sent at once to one REQUESTED booking, one is 200 and the other 409 @BKG-LC-001', async () => {
    const app = await testApp();
    const { receptionist, booking } = await seedDesk(app, StoredBookingStatus.Requested);
    const answers = [
      () => postAnswer(app, receptionist.headers, { bookingId: booking.id, answer: 'confirm' }),
      () =>
        postAnswer(app, receptionist.headers, {
          bookingId: booking.id,
          answer: 'reject',
          body: { reason: REASON },
        }),
    ];

    const responses = await Promise.all(answers.map(answer => answer()));

    expect(responses.map(response => response.statusCode).sort()).toEqual([200, 409]);
    const stored = await readStored(booking.id);
    const events = await readEvents(booking.id);
    expect(events).toHaveLength(1);
    const winner = responses.findIndex(response => response.statusCode === 200);
    expect(stored.status).toBe(
      winner === 0 ? StoredBookingStatus.Confirmed : StoredBookingStatus.Rejected
    );
  });

  it('B-19 AC-5: a booking of another hotel is 404 and unchanged @BKG-AUTH-001 @BKG-DESK-001', async () => {
    const app = await testApp();
    const { booking } = await seedDesk(app, StoredBookingStatus.Requested);
    const other = await insertHotel(openTestDb());
    const stranger = await createReceptionist(app, [other.id]);

    for (const answer of ANSWERS) {
      const response = await postAnswer(app, stranger.headers, {
        bookingId: booking.id,
        answer,
        body: { reason: REASON },
      });
      expect(response.statusCode).toBe(404);
    }
    expect((await readStored(booking.id)).status).toBe(StoredBookingStatus.Requested);
    expect(await readEvents(booking.id)).toEqual([]);
  });

  it('B-19 AC-5: a malformed or unknown booking id is 404', async () => {
    const app = await testApp();
    const { receptionist } = await seedDesk(app, StoredBookingStatus.Requested);

    for (const bookingId of ['not-an-id', '00000000-0000-4000-8000-000000000000']) {
      const response = await postAnswer(app, receptionist.headers, {
        bookingId,
        answer: 'confirm',
      });
      expect(response.statusCode).toBe(404);
    }
  });

  it('B-19 AC-5: without a session 401, a customer or an admin 403', async () => {
    const app = await testApp();
    const { booking } = await seedDesk(app, StoredBookingStatus.Requested);
    const customer = await createSignedInUser(app, Role.Customer);
    const admin = await createSignedInUser(app, Role.Admin);
    const request = { bookingId: booking.id, answer: 'confirm' };

    expect((await postAnswer(app, undefined, request)).statusCode).toBe(401);
    expect((await postAnswer(app, bearer(customer.session), request)).statusCode).toBe(403);
    expect((await postAnswer(app, bearer(admin.session), request)).statusCode).toBe(403);
    expect((await readStored(booking.id)).status).toBe(StoredBookingStatus.Requested);
  });

  it.each([
    { answer: 'confirm', from: StoredBookingStatus.Requested, type: BookingEventType.Confirmed },
    {
      answer: 'request-call',
      from: StoredBookingStatus.Requested,
      type: BookingEventType.CallRequested,
    },
    {
      answer: 'reject',
      from: StoredBookingStatus.NeedsCall,
      type: BookingEventType.Rejected,
      reason: REASON,
    },
  ])('B-19 AC-6: $answer of a $from booking stores one $type event @BKG-EVT-001', async example => {
    const app = await testApp();
    const { hotel, receptionist, booking } = await seedDesk(app, example.from);

    await postAnswer(app, receptionist.headers, {
      bookingId: booking.id,
      answer: example.answer,
      ...(example.reason ? { body: { reason: example.reason } } : {}),
    });

    expect(await readEvents(booking.id)).toEqual([
      {
        type: example.type,
        reason: example.reason ?? null,
        actor_id: receptionist.id,
        hotel_id: hotel.id,
      },
    ]);
  });

  it('B-19 AC-1: the browser may send the answers from the configured origin', async () => {
    const app = await testApp();
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/desk/bookings/00000000-0000-4000-8000-000000000000/reject',
      headers: {
        origin: app.deps.config.corsOrigin,
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

    expect(preflight.headers['access-control-allow-origin']).toBe(app.deps.config.corsOrigin);
    expect(preflight.headers['access-control-allow-methods']).toContain('POST');
  });
});
