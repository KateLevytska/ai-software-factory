import {
  BookingTab,
  buildIdsByTab,
  createStoredStay,
  expectIdsByTab,
} from '../support/booking-list.ts';
import { sendBookingCancel } from '../support/booking-change.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createCustomerWithPhone,
  readBooking,
  readBookingBody,
  sendBookingCreate,
} from '../support/bookings.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { BOOKING_FROM_TODAY, BOOKING_NIGHTS, test } from '../support/fixtures/booking-change.ts';
import { HttpStatus } from '../support/http.ts';

test.describe.configure({ timeout: 30_000 });

/** The states a customer may cancel from (BKG-LC-001). */
const CANCELLABLE_STATES = [StoredStatus.Requested, StoredStatus.Confirmed, StoredStatus.NeedsCall];

for (const status of CANCELLABLE_STATES) {
  test(`B-16 AC-4: cancelling a ${status} booking puts it into CANCELLED, in the cancelled tab only @BKG-LC-001`, async ({
    api,
    customer,
    owner,
    stayRoom,
  }) => {
    const stored = await createStoredStay(
      api,
      { stayRoom, customerId: customer.user.id },
      { status, fromToday: BOOKING_FROM_TODAY, nights: BOOKING_NIGHTS }
    );
    expect(stored.status).toBe(status);

    const response = await sendBookingCancel(owner, stored.id);

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject({ id: stored.id, status: 'CANCELLED' });
    expect(await expectIdsByTab(api, customer.accessToken)).toEqual(
      buildIdsByTab(BookingTab.Cancelled, [stored.id])
    );
  });
}

test('B-16 AC-4: a cancelled booking is kept and read as CANCELLED @BKG-LC-001', async ({
  api,
  owner,
  booking,
}) => {
  const cancelled = await sendBookingCancel(owner, booking.id);
  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);

  const kept = await readBooking(api, owner.token ?? '', booking.id);

  expect(kept).toMatchObject({
    id: booking.id,
    status: 'CANCELLED',
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    canChange: false,
    canCancel: false,
  });
});

test('B-16 AC-4: after the cancellation the stay is offered again: another customer books it @BKG-INV-001', async ({
  api,
  made,
  owner,
  stayRoom,
  booking,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const stay = buildHotelStay(stayRoom.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);
  const blocked = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, stay)
  );
  expect(blocked.status()).toBe(HttpStatus.Conflict);
  const cancelled = await sendBookingCancel(owner, booking.id);
  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);

  const response = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, stay)
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await readBookingBody(response)).toMatchObject({ ...stay, status: 'REQUESTED' });
});
