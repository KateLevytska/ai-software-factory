import {
  buildBookingBody,
  createCustomerWithPhone,
  readBookingBody,
  sendBookingCreate,
} from '../support/bookings.ts';
import { buildStayQuery } from '../support/booking-change.ts';
import { createStayInState } from '../support/desk-answers.ts';
import { expectDeskUntouched, sendDeskCancel, sendDeskRooms } from '../support/desk-change.ts';
import { createCustomerStay, expectDeskBooking } from '../support/desk.ts';
import { listOfferIds, StoredStatus, type OfferPage } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

test.describe.configure({ timeout: 30_000 });

/** Where a second booking of the desk's room starts: apart from the first one's stay. */
const OTHER_STAY_FROM_TODAY = 40;

/** The states the desk may cancel from (BKG-LC-002); the desk offers it on the first two. */
const DESK_CANCEL_STATES = [StoredStatus.Confirmed, StoredStatus.NeedsCall, StoredStatus.Requested];

for (const status of DESK_CANCEL_STATES)
  test(`B-20 AC-4: a ${status} booking is cancelled: the answer and the desk's read show CANCELLED @BKG-LC-002`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const bookingId = await createStayInState(api, frontDesk, {
      customerId: customer.user.id,
      status,
    });
    const before = await expectDeskBooking(api, frontDesk.token, bookingId);

    const response = await sendDeskCancel(api, { token: frontDesk.token, bookingId });

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(before.status).toBe(status);
    expect(await response.json()).toMatchObject({
      id: bookingId,
      status: 'CANCELLED',
      checkIn: before.checkIn,
      checkOut: before.checkOut,
      room: { id: before.room.id },
    });
    expect((await expectDeskBooking(api, frontDesk.token, bookingId)).status).toBe('CANCELLED');
  });

test('B-20 AC-4: the stay of a cancelled booking is offered again and can be booked by another customer @BKG-INV-001', async ({
  api,
  made,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
  });
  const booking = await expectDeskBooking(api, frontDesk.token, bookingId);
  const other = await createCustomerWithPhone(api, made);
  const stay = { checkIn: booking.checkIn, checkOut: booking.checkOut };
  const blocked = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(frontDesk.room.id, stay)
  );
  expect(blocked.status()).toBe(HttpStatus.Conflict);
  const cancel = await sendDeskCancel(api, { token: frontDesk.token, bookingId });
  expect(cancel.status(), await cancel.text()).toBe(HttpStatus.Ok);

  const created = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(frontDesk.room.id, stay)
  );

  expect(created.status(), await created.text()).toBe(HttpStatus.Created);
  expect(await readBookingBody(created)).toMatchObject({ ...stay, status: 'REQUESTED' });
});

test('B-20 AC-4: the cancelled booking’s own room is listed as free for its stay by available-rooms of another booking @BKG-INV-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const cancelledId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
  });
  const cancelled = await expectDeskBooking(api, frontDesk.token, cancelledId);
  const otherId = await createCustomerStay(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
    fromToday: OTHER_STAY_FROM_TODAY,
    nights: 2,
  });
  const query = buildStayQuery({ checkIn: cancelled.checkIn, checkOut: cancelled.checkOut }, 1);
  const before = await sendDeskRooms(api, { token: frontDesk.token, bookingId: otherId }, query);
  expect(before.status(), await before.text()).toBe(HttpStatus.Ok);
  expect(listOfferIds((await before.json()) as OfferPage)).toEqual([]);
  const cancel = await sendDeskCancel(api, { token: frontDesk.token, bookingId: cancelledId });
  expect(cancel.status(), await cancel.text()).toBe(HttpStatus.Ok);

  const after = await sendDeskRooms(api, { token: frontDesk.token, bookingId: otherId }, query);

  expect(after.status(), await after.text()).toBe(HttpStatus.Ok);
  expect(listOfferIds((await after.json()) as OfferPage)).toEqual([frontDesk.room.id]);
});

test('B-20 AC-4: cancelling a cancelled booking is 409 naming BKG-LC-002 and nothing changes @BKG-LC-002', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Cancelled,
  });
  const before = await expectDeskBooking(api, frontDesk.token, bookingId);

  const refused = await sendDeskCancel(api, { token: frontDesk.token, bookingId });

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc002);
  await expectDeskUntouched(api, frontDesk.token, before);
});
