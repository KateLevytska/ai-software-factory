// B-14 AC-8 (and UC-8): GET /bookings/{bookingId} — the state the booking shows now, and whether the
// customer may still change, cancel or review it. A read never writes (BKG-LC-001).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import type { Booking } from '../../../src/features/bookings/schemas.ts';
import { testApp, TODAY } from '../../support/app.ts';
import {
  buildBookingBody,
  buildStayAfter,
  createCustomer,
  getBooking,
  PHONE,
  postBooking,
} from '../../support/bookings.ts';
import {
  insertHotel,
  insertPhoto,
  insertReview,
  insertRoom,
  openTestDb,
} from '../../support/db.ts';
import { buildTestBooking, makeTestBooking, setNow } from '../../support/stays.ts';

const { changeWindowHours } = PRODUCT_CONFIG.domain.stay;
const MS_PER_HOUR = 3_600_000;
/** The hotels of the tests check guests in at 14:00 in Europe/Kyiv, UTC+2 until 28.03.2027. */
const CHECK_IN_UTC = '12:00:00Z';

type App = Awaited<ReturnType<typeof testApp>>;

/** A room, a customer, and a booking of the stored state in the stay made through the test support. */
async function createStoredBooking(
  app: App,
  stay: { from: string; to: string },
  state: { status: StoredBookingStatus; rejectionReason?: string }
) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const customer = await createCustomer(app, { phone: PHONE });
  const made = await makeTestBooking(
    app,
    buildTestBooking(
      { roomId: room.id, customerId: customer.id, checkIn: stay.from, checkOut: stay.to },
      state
    )
  );
  return { db, hotel, room, customer, bookingId: made.id };
}

async function readBooking(app: App, customer: { headers: { authorization: string } }, id: string) {
  const response = await getBooking(app, customer.headers, id);
  expect(response.statusCode).toBe(200);
  return response.json<Booking>();
}

describe('what may be done with a booking now', () => {
  it('B-14 AC-8: a REQUESTED booking far ahead may be changed and cancelled, not reviewed @BKG-LC-002', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });

    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, buildStayAfter(TODAY, 9, 12)))
    ).json<Booking>();

    expect(booking).toMatchObject({ canChange: true, canCancel: true, canReview: false });
  });

  it('B-14 AC-8: the window closes the configured hours before the hotel check-in time, in the hotel zone @BKG-LC-002 @BKG-INV-004', async () => {
    const app = await testApp();
    const { room } = await createRoom();
    const customer = await createCustomer(app, { phone: PHONE });
    const stay = buildStayAfter(TODAY, 9, 12);
    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, stay))
    ).json<Booking>();
    const lastMoment = Date.parse(`${stay.from}T${CHECK_IN_UTC}`) - changeWindowHours * MS_PER_HOUR;

    await setNow(app, new Date(lastMoment).toISOString());
    const atTheLimit = await readBooking(app, customer, booking.id);
    await setNow(app, new Date(lastMoment + 1000).toISOString());
    const afterIt = await readBooking(app, customer, booking.id);

    expect(atTheLimit).toMatchObject({ status: 'REQUESTED', canChange: true, canCancel: true });
    expect(afterIt).toMatchObject({ status: 'REQUESTED', canChange: false, canCancel: false });
  });

  it.each([
    [StoredBookingStatus.Requested, true],
    [StoredBookingStatus.NeedsCall, true],
    [StoredBookingStatus.Confirmed, true],
    [StoredBookingStatus.Rejected, false],
    [StoredBookingStatus.Cancelled, false],
  ])(
    'B-14 AC-8: a %s booking far ahead: may be changed and cancelled is %s @BKG-LC-002 @BKG-LC-001',
    async (status, allowed) => {
      const app = await testApp();
      const { customer, bookingId } = await createStoredBooking(app, buildStayAfter(TODAY, 9, 12), {
        status,
        ...(status === StoredBookingStatus.Rejected ? { rejectionReason: 'No room.' } : {}),
      });

      const booking = await readBooking(app, customer, bookingId);

      expect(booking).toMatchObject({
        status,
        canChange: allowed,
        canCancel: allowed,
        canReview: false,
      });
      expect(booking.rejectionReason).toBe(
        status === StoredBookingStatus.Rejected ? 'No room.' : null
      );
    }
  );

  it('B-14 AC-8: a CONFIRMED booking is IN_PROGRESS from the check-in time of the hotel and then cannot be changed @BKG-LC-001 @BKG-LC-002', async () => {
    const app = await testApp();
    const stay = buildStayAfter(TODAY, 1, 4);
    const { customer, bookingId } = await createStoredBooking(app, stay, {
      status: StoredBookingStatus.Confirmed,
    });

    await setNow(app, `${stay.from}T11:59:00Z`);
    const before = await readBooking(app, customer, bookingId);
    await setNow(app, `${stay.from}T12:00:00Z`);
    const started = await readBooking(app, customer, bookingId);

    expect(before.status).toBe('CONFIRMED');
    expect(started).toMatchObject({
      status: 'IN_PROGRESS',
      canChange: false,
      canCancel: false,
      canReview: false,
    });
  });

  it('B-14 AC-8: a CONFIRMED booking is COMPLETED from the check-out day and may be reviewed once @BKG-LC-001 @BKG-REV-001', async () => {
    const app = await testApp();
    const stay = buildStayAfter(TODAY, 1, 4);
    const { db, customer, bookingId } = await createStoredBooking(app, stay, {
      status: StoredBookingStatus.Confirmed,
    });
    await setNow(app, `${stay.to}T00:00:00Z`);

    const completed = await readBooking(app, customer, bookingId);
    await insertReview(db, { booking_id: bookingId, rating: 5 });
    const reviewed = await readBooking(app, customer, bookingId);

    expect(completed).toMatchObject({
      status: 'COMPLETED',
      hasReview: false,
      canReview: true,
      canChange: false,
    });
    expect(reviewed).toMatchObject({ status: 'COMPLETED', hasReview: true, canReview: false });
  });

  it('B-14 AC-8: reading a booking twice changes nothing stored @BKG-LC-001', async () => {
    const app = await testApp();
    const stay = buildStayAfter(TODAY, 1, 4);
    const { db, customer, bookingId } = await createStoredBooking(app, stay, {
      status: StoredBookingStatus.Confirmed,
    });
    await setNow(app, `${stay.to}T00:00:00Z`);

    await readBooking(app, customer, bookingId);
    await readBooking(app, customer, bookingId);

    const stored = await db
      .selectFrom('bookings')
      .select('status')
      .where('id', '=', bookingId)
      .executeTakeFirstOrThrow();
    expect(stored.status).toBe(StoredBookingStatus.Confirmed);
  });
});

describe('the hotel and the room of a booking', () => {
  it('B-14 AC-1: the booking names the cover photo of its hotel and still reads when the hotel and the room were deleted @BKG-RES-003', async () => {
    const app = await testApp();
    const { db, hotel, room } = await createRoom();
    const photo = await insertPhoto(db, { hotel_id: hotel.id });
    const customer = await createCustomer(app, { phone: PHONE });
    const booking = (
      await postBooking(app, customer.headers, buildBookingBody(room, buildStayAfter(TODAY, 9, 12)))
    ).json<Booking>();
    const deletedAt = new Date('2027-03-01T10:00:00Z');
    await db
      .updateTable('rooms')
      .set({ deleted_at: deletedAt })
      .where('id', '=', room.id)
      .execute();
    await db
      .updateTable('hotels')
      .set({ deleted_at: deletedAt })
      .where('id', '=', hotel.id)
      .execute();

    const read = await readBooking(app, customer, booking.id);

    expect(read.hotel.photo?.id).toBe(photo.id);
    expect(read.hotel).toMatchObject({ id: hotel.id, name: hotel.name, deleted: true });
    expect(read.room.name).toBe(room.name);
  });
});

/** A hotel with one room of the capacity 3 at 100 per night. */
async function createRoom() {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, { capacity: 3, price_per_night: '100.00' });
  return { db, hotel, room };
}
