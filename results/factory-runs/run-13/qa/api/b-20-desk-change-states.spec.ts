import type { APIRequestContext } from '@playwright/test';
import { CHANGE_ROOM_CAPACITY } from '../support/booking-change.ts';
import { readBooking } from '../support/bookings.ts';
import { sendDeskAnswer, createStayInState, DeskAnswer } from '../support/desk-answers.ts';
import {
  buildDeskChange,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  DESK_OTHER_PRICE,
  expectDeskUntouched,
  sendDeskCancel,
  sendDeskChange,
} from '../support/desk-change.ts';
import { expectDeskBooking, type FrontDesk } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';
import { buildHotelStay } from '../support/bookings.ts';

test.describe.configure({ timeout: 30_000 });

/** The states a receptionist may change from: the change keeps each of them. */
const DESK_CHANGE_STATES = [StoredStatus.Confirmed, StoredStatus.NeedsCall];

for (const status of DESK_CHANGE_STATES) {
  test(`B-20 AC-1: a ${status} booking is saved with the new room, dates, guests and price and stays ${status} @BKG-LC-001`, async ({
    api,
    admin,
    customer,
    frontDesk,
  }) => {
    const bookingId = await createStayInState(api, frontDesk, {
      customerId: customer.user.id,
      status,
    });
    const other = await createRoom(admin, frontDesk.hotel.id, { pricePerNight: DESK_OTHER_PRICE });
    const stay = buildHotelStay(frontDesk.hotel, DESK_MOVED_FROM_TODAY, DESK_MOVED_NIGHTS);

    const response = await sendDeskChange(
      api,
      { token: frontDesk.token, bookingId },
      buildDeskChange(frontDesk, {
        roomId: other.id,
        fromToday: DESK_MOVED_FROM_TODAY,
        nights: DESK_MOVED_NIGHTS,
        guests: CHANGE_ROOM_CAPACITY,
      })
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    const expected = {
      id: bookingId,
      ...stay,
      nights: DESK_MOVED_NIGHTS,
      guests: CHANGE_ROOM_CAPACITY,
      status,
      hotel: { id: frontDesk.hotel.id },
      room: { id: other.id },
      price: {
        amount: DESK_OTHER_PRICE * DESK_MOVED_NIGHTS,
        currency: PRODUCT_CONFIG.identity.currency,
      },
    };
    expect(await response.json()).toMatchObject(expected);
    expect(await expectDeskBooking(api, frontDesk.token, bookingId)).toMatchObject(expected);
  });
}

test('B-20 AC-1: the customer reads the changed booking with the new room and the kept state, not REQUESTED @BKG-LC-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
  });
  const other = await createRoom(admin, frontDesk.hotel.id);
  const change = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId },
    buildDeskChange(frontDesk, {
      roomId: other.id,
      fromToday: DESK_MOVED_FROM_TODAY,
      nights: DESK_MOVED_NIGHTS,
    })
  );
  expect(change.status(), await change.text()).toBe(HttpStatus.Ok);

  const seen = await readBooking(api, customer.accessToken, bookingId);

  expect(seen).toMatchObject({
    id: bookingId,
    status: 'CONFIRMED',
    room: { id: other.id },
    ...buildHotelStay(frontDesk.hotel, DESK_MOVED_FROM_TODAY, DESK_MOVED_NIGHTS),
  });
});

test('B-20 AC-1: a REQUESTED booking is 409 naming BKG-LC-001 and nothing changes @BKG-LC-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  const before = await expectDeskBooking(api, frontDesk.token, bookingId);

  const refused = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId },
    buildDeskChange(frontDesk, { fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS })
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc001);
  expect(before.status).toBe('REQUESTED');
  await expectDeskUntouched(api, frontDesk.token, before);
});

test('B-20 AC-1: once confirmed, a REQUESTED booking can be changed and the change keeps CONFIRMED @BKG-LC-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  const confirm = await sendDeskAnswer(api, {
    token: frontDesk.token,
    bookingId,
    answer: DeskAnswer.Confirm,
  });
  expect(confirm.status(), await confirm.text()).toBe(HttpStatus.Ok);

  const response = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId },
    buildDeskChange(frontDesk, { fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({
    id: bookingId,
    status: 'CONFIRMED',
    ...buildHotelStay(frontDesk.hotel, DESK_MOVED_FROM_TODAY, DESK_MOVED_NIGHTS),
  });
});

/** The states a booking cannot leave: neither a change nor a cancellation is allowed from them. */
const TERMINAL_DESK_STATES = [StoredStatus.Rejected, StoredStatus.Cancelled];

/** Who sends an operation on a terminal booking: the receptionist's token and the booking. */
interface TerminalCall {
  api: APIRequestContext;
  token: string;
  bookingId: string;
  desk: FrontDesk;
}

/** The two operations a terminal booking refuses. */
const TERMINAL_OPERATIONS = [
  {
    name: 'changed',
    send: async (call: TerminalCall) =>
      sendDeskChange(
        call.api,
        call,
        buildDeskChange(call.desk, { fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS })
      ),
  },
  { name: 'cancelled', send: async (call: TerminalCall) => sendDeskCancel(call.api, call) },
];

for (const status of TERMINAL_DESK_STATES)
  for (const operation of TERMINAL_OPERATIONS)
    test(`B-20 AC-1: a ${status} booking cannot be ${operation.name}: 409 naming BKG-LC-002, nothing changes @BKG-LC-002`, async ({
      api,
      customer,
      frontDesk,
    }) => {
      const bookingId = await createStayInState(api, frontDesk, {
        customerId: customer.user.id,
        status,
      });
      const before = await expectDeskBooking(api, frontDesk.token, bookingId);

      const refused = await operation.send({
        api,
        token: frontDesk.token,
        bookingId,
        desk: frontDesk,
      });

      expect(refused.status()).toBe(HttpStatus.Conflict);
      expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc002);
      expect(before.status).toBe(status);
      await expectDeskUntouched(api, frontDesk.token, before);
    });
