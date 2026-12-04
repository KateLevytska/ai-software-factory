// B-15 (UC-8): GET /bookings — the customer's own bookings by tab, each in the state the hotel's clock
// gives it. A read never writes (BKG-LC-001).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { Role } from '../../../src/core/security.ts';
import type { BookingPage } from '../../../src/features/bookings/schemas.ts';
import { createSignedInUser, readProblemFields, testApp, TODAY } from '../../support/app.ts';
import { bearer } from '../../support/app.ts';
import { buildStayAfter, createCustomer, listBookings, PHONE } from '../../support/bookings.ts';
import { insertHotel, insertReview, insertRoom, openTestDb } from '../../support/db.ts';
import { addDays, buildTestBooking, makeTestBooking, setNow } from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Customer = Awaited<ReturnType<typeof createCustomer>>;

/** What a booking of a test is: its stored state, the days of its stay after today, and a reason. */
interface Seed {
  readonly status: StoredBookingStatus;
  readonly from: number;
  readonly to: number;
  readonly rejectionReason?: string;
}

/** A booking of the customer in a room of its own hotel; returns its id. */
async function seedBooking(app: App, owner: Customer, seed: Seed): Promise<string> {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const stay = buildStayAfter(TODAY, seed.from, seed.to);
  const made = await makeTestBooking(
    app,
    buildTestBooking(
      { roomId: room.id, customerId: owner.id, checkIn: stay.from, checkOut: stay.to },
      {
        status: seed.status,
        ...(seed.rejectionReason ? { rejectionReason: seed.rejectionReason } : {}),
      }
    )
  );
  return made.id;
}

async function readPage(
  app: App,
  owner: Customer,
  query: { tab: string; page?: number; size?: number }
): Promise<BookingPage> {
  const response = await listBookings(app, owner.headers, query);
  expect(response.statusCode).toBe(200);
  return response.json<BookingPage>();
}

const readTab = (app: App, owner: Customer, tab: string): Promise<BookingPage> =>
  readPage(app, owner, { tab });

const listIds = (page: BookingPage): string[] => page.items.map(booking => booking.id);

/** One booking of each stored state, all ahead of today, and one more of another customer. */
async function seedEveryState(app: App) {
  const owner = await createCustomer(app, { phone: PHONE });
  const other = await createCustomer(app, { phone: PHONE });
  const ids = {
    requested: await seedBooking(app, owner, {
      status: StoredBookingStatus.Requested,
      from: 5,
      to: 8,
    }),
    needsCall: await seedBooking(app, owner, {
      status: StoredBookingStatus.NeedsCall,
      from: 6,
      to: 9,
    }),
    confirmed: await seedBooking(app, owner, {
      status: StoredBookingStatus.Confirmed,
      from: 7,
      to: 10,
    }),
    cancelled: await seedBooking(app, owner, {
      status: StoredBookingStatus.Cancelled,
      from: 8,
      to: 11,
    }),
    rejected: await seedBooking(app, owner, {
      status: StoredBookingStatus.Rejected,
      from: 9,
      to: 12,
      rejectionReason: 'No room.',
    }),
    others: await seedBooking(app, other, {
      status: StoredBookingStatus.Requested,
      from: 5,
      to: 8,
    }),
  };
  return { owner, ids };
}

describe('the tabs of the customer', () => {
  it("B-15 AC-1: upcoming holds the open bookings, cancelled the closed ones, and nobody else's @BKG-AUTH-001 @BKG-LC-001", async () => {
    const app = await testApp();
    const { owner, ids } = await seedEveryState(app);

    const upcoming = await readTab(app, owner, 'upcoming');
    const past = await readTab(app, owner, 'past');
    const cancelled = await readTab(app, owner, 'cancelled');

    expect(listIds(upcoming)).toEqual([ids.requested, ids.needsCall, ids.confirmed]);
    expect(upcoming.total).toBe(3);
    expect(listIds(past)).toEqual([]);
    expect(past.total).toBe(0);
    expect(listIds(cancelled)).toEqual([ids.rejected, ids.cancelled]);
    expect(upcoming.items.map(booking => booking.status)).toEqual([
      'REQUESTED',
      'NEEDS_CALL',
      'CONFIRMED',
    ]);
  });

  it('B-15 AC-1: past holds what is over, by the hotel check-out date, and upcoming no longer does @BKG-LC-001', async () => {
    const app = await testApp();
    const { owner, ids } = await seedEveryState(app);
    await setNow(app, `${addDays(TODAY, 10)}T12:00:00Z`);

    const upcoming = await readTab(app, owner, 'upcoming');
    const past = await readTab(app, owner, 'past');

    expect(listIds(upcoming)).toEqual([]);
    expect(listIds(past)).toEqual([ids.confirmed, ids.needsCall, ids.requested]);
    expect(past.items.map(booking => booking.status)).toEqual([
      'COMPLETED',
      'NEEDS_CALL',
      'REQUESTED',
    ]);
  });

  it('B-15 AC-5: a rejected booking shows its reason and the others none @BKG-LC-001', async () => {
    const app = await testApp();
    const { owner, ids } = await seedEveryState(app);

    const cancelled = await readTab(app, owner, 'cancelled');

    expect(cancelled.items.map(booking => [booking.id, booking.rejectionReason])).toEqual([
      [ids.rejected, 'No room.'],
      [ids.cancelled, null],
    ]);
  });
});

describe('the order and the pages', () => {
  it('B-15 AC-2: upcoming is by check-in ascending, past and cancelled descending, in pages with the total @BKG-AUTH-001', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const stored = StoredBookingStatus.Cancelled;
    const late = await seedBooking(app, owner, { status: stored, from: 9, to: 11 });
    const early = await seedBooking(app, owner, { status: stored, from: 3, to: 5 });
    const middle = await seedBooking(app, owner, { status: stored, from: 6, to: 8 });
    const open = StoredBookingStatus.Requested;
    const openLate = await seedBooking(app, owner, { status: open, from: 9, to: 11 });
    const openEarly = await seedBooking(app, owner, { status: open, from: 3, to: 5 });

    const upcoming = await readTab(app, owner, 'upcoming');
    const cancelled = await readTab(app, owner, 'cancelled');
    const second = await readPage(app, owner, { tab: 'cancelled', page: 1, size: 2 });

    expect(listIds(upcoming)).toEqual([openEarly, openLate]);
    expect(listIds(cancelled)).toEqual([late, middle, early]);
    expect(second).toMatchObject({ total: 3, page: 1, size: 2 });
    expect(listIds(second)).toEqual([early]);
  });

  it('B-15 AC-2: the same check-in is ordered by id @BKG-AUTH-001', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const seed = { status: StoredBookingStatus.Requested, from: 4, to: 6 };
    const first = await seedBooking(app, owner, seed);
    const second = await seedBooking(app, owner, seed);

    const upcoming = await readTab(app, owner, 'upcoming');

    expect(listIds(upcoming)).toEqual([first, second].sort());
  });

  it.each([
    ['an unknown tab', { tab: 'soon' }, ['tab']],
    ['no tab', {}, ['tab']],
    ['an unknown parameter', { tab: 'past', sort: 'id' }, ['sort']],
    ['a size of 0', { tab: 'past', size: 0 }, ['size']],
    ['a negative page', { tab: 'past', page: -1 }, ['page']],
  ])('B-15 AC-2: %s is a 422 naming it', async (_name, query, fields) => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });

    const response = await listBookings(app, owner.headers, query);

    expect(response.statusCode).toBe(422);
    expect(readProblemFields(response)).toEqual(fields);
  });
});

describe('the state at the hotel clock', () => {
  it('B-15 AC-3: CONFIRMED is IN_PROGRESS from the hotel check-in time and COMPLETED from the start of the check-out date, and CONFIRMED again when the clock is set back @BKG-LC-001 @BKG-INV-004', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const stay = buildStayAfter(TODAY, 1, 4);
    const bookingId = await seedBooking(app, owner, {
      status: StoredBookingStatus.Confirmed,
      from: 1,
      to: 4,
    });
    const findStateAt = async (instant: string, tab: string) => {
      await setNow(app, instant);
      const page = await readTab(app, owner, tab);
      return page.items.filter(booking => booking.id === bookingId).map(booking => booking.status);
    };

    // The hotel is in Europe/Kyiv, UTC+2 at that time of the year; it checks guests in at 14:00.
    const beforeCheckIn = await findStateAt(`${stay.from}T11:59:00Z`, 'upcoming');
    const atCheckIn = await findStateAt(`${stay.from}T12:00:00Z`, 'upcoming');
    const lastMinute = await findStateAt(`${addDays(stay.to, -1)}T21:59:00Z`, 'upcoming');
    const atCheckOutDay = await findStateAt(`${addDays(stay.to, -1)}T22:00:00Z`, 'past');
    const setBack = await findStateAt(`${TODAY}T10:00:00Z`, 'upcoming');

    expect(beforeCheckIn).toEqual(['CONFIRMED']);
    expect(atCheckIn).toEqual(['IN_PROGRESS']);
    expect(lastMinute).toEqual(['IN_PROGRESS']);
    expect(atCheckOutDay).toEqual(['COMPLETED']);
    expect(setBack).toEqual(['CONFIRMED']);
  });

  it('B-15 AC-4: a REQUESTED booking keeps its state when its check-in date has passed @BKG-LC-001', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const bookingId = await seedBooking(app, owner, {
      status: StoredBookingStatus.Requested,
      from: 1,
      to: 4,
    });
    await setNow(app, `${addDays(TODAY, 2)}T12:00:00Z`);

    const upcoming = await readTab(app, owner, 'upcoming');
    await setNow(app, `${addDays(TODAY, 4)}T12:00:00Z`);
    const past = await readTab(app, owner, 'past');

    expect(upcoming.items.map(booking => [booking.id, booking.status])).toEqual([
      [bookingId, 'REQUESTED'],
    ]);
    expect(past.items.map(booking => [booking.id, booking.status])).toEqual([
      [bookingId, 'REQUESTED'],
    ]);
  });

  it('B-15 AC-3: listing writes nothing: a CONFIRMED booking read as COMPLETED stays CONFIRMED in storage @BKG-LC-001', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const bookingId = await seedBooking(app, owner, {
      status: StoredBookingStatus.Confirmed,
      from: 1,
      to: 4,
    });
    await setNow(app, `${addDays(TODAY, 10)}T12:00:00Z`);

    await readTab(app, owner, 'past');
    await readTab(app, owner, 'past');

    const stored = await openTestDb()
      .selectFrom('bookings')
      .select('status')
      .where('id', '=', bookingId)
      .executeTakeFirstOrThrow();
    expect(stored.status).toBe(StoredBookingStatus.Confirmed);
  });
});

describe('who may list', () => {
  it('B-15 AC-5: without a session it is 401', async () => {
    const app = await testApp();

    const response = await listBookings(app, undefined, { tab: 'upcoming' });

    expect(response.statusCode).toBe(401);
  });

  it.each([Role.Receptionist, Role.Admin])('B-15 AC-5: a %s is 403 @BKG-AUTH-001', async role => {
    const app = await testApp();
    const staff = await createSignedInUser(app, role);

    const response = await listBookings(app, bearer(staff.session), { tab: 'upcoming' });

    expect(response.statusCode).toBe(403);
  });
});

describe('the review of a past booking', () => {
  it('B-15 AC-1: a COMPLETED booking offers a review until one is left @BKG-REV-001 @BKG-LC-001', async () => {
    const app = await testApp();
    const owner = await createCustomer(app, { phone: PHONE });
    const confirmed = { status: StoredBookingStatus.Confirmed, from: 1, to: 4 };
    const reviewedId = await seedBooking(app, owner, confirmed);
    const openId = await seedBooking(app, owner, confirmed);
    await insertReview(openTestDb(), { booking_id: reviewedId, rating: 4 });
    await setNow(app, `${addDays(TODAY, 10)}T12:00:00Z`);

    const past = await readTab(app, owner, 'past');

    const findReviewFlags = (id: string) =>
      past.items
        .filter(booking => booking.id === id)
        .map(booking => [booking.status, booking.hasReview, booking.canReview]);
    expect(findReviewFlags(reviewedId)).toEqual([['COMPLETED', true, false]]);
    expect(findReviewFlags(openId)).toEqual([['COMPLETED', false, true]]);
  });
});
