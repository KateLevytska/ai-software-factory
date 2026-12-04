import { addDays, readLocalMoment } from '../support/dates.ts';
import {
  BOOKING_TIME_ZONE,
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createStoredBooking,
  readBookingBody,
  sendBookingCreate,
  sendBookingRead,
  WESTERN_ZONE,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const MINUTES_IN_AN_HOUR = 60;
const WINDOW_MINUTES = PRODUCT_CONFIG.domain.stay.changeWindowHours * MINUTES_IN_AN_HOUR;
const MARGIN_MINUTES = 5;
const REASON = 'Closed for repairs';

const WINDOW_ROWS = [
  {
    name: 'in good time before the change window',
    minutes: WINDOW_MINUTES + MARGIN_MINUTES,
    open: true,
  },
  { name: 'inside the change window', minutes: WINDOW_MINUTES - MARGIN_MINUTES, open: false },
  { name: 'after the hotel check-in time', minutes: -MARGIN_MINUTES, open: false },
];

/** The states that may be changed and cancelled, and the zones the window is counted in. */
const WINDOW_STATUSES = [StoredStatus.Requested, StoredStatus.NeedsCall, StoredStatus.Confirmed];
const WINDOW_ZONES = [BOOKING_TIME_ZONE, WESTERN_ZONE];

/**
 * Every zone, state and moment of the change window: one case each. A CONFIRMED booking whose
 * check-in time has passed is shown as IN_PROGRESS (derived from the clock).
 */
const WINDOW_CASES = WINDOW_ZONES.flatMap(zone =>
  WINDOW_STATUSES.flatMap(status =>
    WINDOW_ROWS.map(row => ({
      ...row,
      zone,
      status,
      shown: status === StoredStatus.Confirmed && row.minutes < 0 ? 'IN_PROGRESS' : status,
    }))
  )
);

/** Bookings stored in a state, with the stay (days from today, nights) and what the customer sees of them. */
const STATE_ROWS = [
  {
    name: 'a NEEDS_CALL booking far from check-in may be changed and cancelled',
    stored: StoredStatus.NeedsCall,
    fromToday: 30,
    expected: { status: 'NEEDS_CALL', canChange: true, canCancel: true, canReview: false },
  },
  {
    name: 'a CONFIRMED booking far from check-in may be changed and cancelled',
    stored: StoredStatus.Confirmed,
    fromToday: 30,
    expected: { status: 'CONFIRMED', canChange: true, canCancel: true, canReview: false },
  },
  {
    name: 'a REJECTED booking may not be changed or cancelled and shows the reason',
    stored: StoredStatus.Rejected,
    fromToday: 30,
    expected: {
      status: 'REJECTED',
      canChange: false,
      canCancel: false,
      canReview: false,
      rejectionReason: REASON,
    },
  },
  {
    name: 'a CANCELLED booking may not be changed or cancelled',
    stored: StoredStatus.Cancelled,
    fromToday: 30,
    expected: { status: 'CANCELLED', canChange: false, canCancel: false, canReview: false },
  },
  {
    name: 'a CONFIRMED booking whose stay is over is COMPLETED: reviewable, not changeable, not cancellable',
    stored: StoredStatus.Confirmed,
    fromToday: -5,
    expected: {
      status: 'COMPLETED',
      hasReview: false,
      canChange: false,
      canCancel: false,
      canReview: true,
    },
  },
  {
    name: 'a CONFIRMED booking whose stay is running is IN_PROGRESS: nothing may be done to it',
    stored: StoredStatus.Confirmed,
    fromToday: -1,
    expected: { status: 'IN_PROGRESS', canChange: false, canCancel: false, canReview: false },
  },
  {
    name: 'a booking nobody answered before its stay ended is not reviewable and not changeable',
    stored: StoredStatus.Requested,
    fromToday: -5,
    expected: { status: 'REQUESTED', canChange: false, canCancel: false, canReview: false },
  },
];

test('B-14 AC-8: a new booking far from check-in may be changed and cancelled, not reviewed @BKG-LC-002', async ({
  api,
  customer,
  stayRoom,
}) => {
  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, 2))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const booking = await readBookingBody(response);
  expect(booking).toMatchObject({ canChange: true, canCancel: true, canReview: false });
  const read = await sendBookingRead(api, customer.accessToken, booking.id);
  expect(read.status()).toBe(HttpStatus.Ok);
  expect(await readBookingBody(read)).toMatchObject({
    canChange: true,
    canCancel: true,
    canReview: false,
  });
});

for (const row of WINDOW_CASES) {
  test(`B-14 AC-8: a ${row.status} booking ${row.name} of a hotel in ${row.zone} has canChange and canCancel ${row.open} @BKG-LC-002 @BKG-INV-004`, async ({
    api,
    admin,
    made,
    customer,
  }) => {
    // The hotel's check-in time is set to the moment `row.minutes` from now in its zone.
    const moment = readLocalMoment(row.zone, row.minutes);
    const { hotel, room } = await createBookableRoom(admin, made, {
      hotel: { timeZone: row.zone, checkInTime: moment.time },
    });
    const stored = await createStoredBooking(api, {
      roomId: room.id,
      customerId: customer.user.id,
      guests: 1,
      status: row.status,
      checkIn: moment.date,
      checkOut: addDays(moment.date, 1),
    });

    const response = await sendBookingRead(api, customer.accessToken, stored.id);

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject({
      status: row.shown,
      hotel: { id: hotel.id, timeZone: row.zone, checkInTime: moment.time },
      canChange: row.open,
      canCancel: row.open,
      canReview: false,
    });
  });
}

for (const row of STATE_ROWS) {
  test(`B-14 AC-8: ${row.name} @BKG-LC-001 @BKG-LC-002`, async ({ api, customer, stayRoom }) => {
    const nights = row.fromToday === -1 ? 3 : 2;
    const stored = await createStoredBooking(api, {
      ...buildHotelStay(stayRoom.hotel, row.fromToday, nights),
      roomId: stayRoom.room.id,
      customerId: customer.user.id,
      guests: 1,
      status: row.stored,
      ...(row.stored === StoredStatus.Rejected ? { rejectionReason: REASON } : {}),
    });

    const response = await sendBookingRead(api, customer.accessToken, stored.id);

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject(row.expected);
  });
}
