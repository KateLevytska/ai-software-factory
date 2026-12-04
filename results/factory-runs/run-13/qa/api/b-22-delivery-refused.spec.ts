import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { Made } from '../support/accounts.ts';
import {
  buildChangeBody,
  sendBookingCancel,
  sendBookingChange,
} from '../support/booking-change.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createBooking,
  createCustomerWithPhone,
  sendBookingCreate,
} from '../support/bookings.ts';
import { buildDeskChange, sendDeskCancel, sendDeskChange } from '../support/desk-change.ts';
import {
  createStayInState,
  DeskAnswer,
  expectDeskAnswered,
  sendDeskAnswer,
} from '../support/desk-answers.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  bookAtHotelOf,
  expectAnnounced,
  expectOnlyBookingsAnnounced,
  NOTIFIED_FROM_TODAY,
  NOTIFIED_LATER_FROM_TODAY,
  NOTIFIED_MOVED_TO_TODAY,
  NOTIFIED_NIGHTS,
  readRecipient,
  type NotifiedDesk,
} from '../support/notifications.ts';
import type { SignedInCustomer } from '../support/profile.ts';
import { RuleId } from '../support/rule-id.ts';
import { ROOM_CAPACITY } from '../support/stay-rules.ts';

interface RefusedBooking {
  name: string;
  status: HttpStatus;
  /** Another customer already holds the stay, so the request is the second for it. */
  stayTaken: boolean;
  guests: number;
  rule?: RuleId;
  field?: string;
}

const REFUSED_BOOKINGS: RefusedBooking[] = [
  {
    name: 'the stay is taken',
    status: HttpStatus.Conflict,
    stayTaken: true,
    guests: 1,
    rule: RuleId.BkgInv001,
  },
  {
    name: 'more guests than the room holds',
    status: HttpStatus.Unprocessable,
    stayTaken: false,
    guests: ROOM_CAPACITY + 1,
    field: 'guests',
  },
];

interface RefusedSetting {
  api: APIRequestContext;
  made: Made;
  customer: SignedInCustomer;
  desk: NotifiedDesk;
}

/**
 * A booking request that is refused, then a valid booking of the same customer: the worker takes events in order, so when the
 * valid one is announced, a refused request's event (if one were stored) would be too. Returns the refused answer, the one who
 * asked and the bookings that must be announced and no more.
 */
async function sendRefusedBooking(
  setting: RefusedSetting,
  row: RefusedBooking
): Promise<{ refused: APIResponse; requester: SignedInCustomer; announced: string[] }> {
  const { api, made, customer, desk } = setting;
  const first = row.stayTaken ? [await bookAtHotelOf(api, { customer, desk })] : [];
  const requester = row.stayTaken ? await createCustomerWithPhone(api, made) : customer;
  const stay = buildHotelStay(desk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const refused = await sendBookingCreate(
    api,
    requester.accessToken,
    buildBookingBody(desk.room.id, stay, { guests: row.guests })
  );
  const next = await bookAtHotelOf(api, {
    customer: requester,
    desk,
    fromToday: NOTIFIED_LATER_FROM_TODAY,
  });
  return { refused, requester, announced: [...first, next].map(booking => booking.id) };
}

for (const row of REFUSED_BOOKINGS) {
  test(`B-22 AC-4: a booking request answered ${row.status} (${row.name}) gives no receptionist a notification or an e-mail @BKG-EVT-001`, async ({
    api,
    made,
    customer,
    hotelDesks,
  }) => {
    const { refused, announced } = await sendRefusedBooking(
      { api, made, customer, desk: hotelDesks[0]! },
      row
    );

    expect(refused.status(), await refused.text()).toBe(row.status);
    const problem = await readProblem(refused);
    if (row.rule) expect(problem.rule).toBe(row.rule);
    else expect(listProblemFields(problem)).toContain(row.field);
    for (const desk of hotelDesks) await expectOnlyBookingsAnnounced(api, desk, announced);
  });

  test(`B-22 AC-4: a booking request answered ${row.status} (${row.name}) gives the one who asked no notification either @BKG-EVT-001`, async ({
    api,
    made,
    customer,
    hotelDesks,
  }) => {
    const { refused, requester, announced } = await sendRefusedBooking(
      { api, made, customer, desk: hotelDesks[0]! },
      row
    );
    expect(refused.status(), await refused.text()).toBe(row.status);
    await expectOnlyBookingsAnnounced(api, hotelDesks[0]!, announced);

    await expectOnlyBookingsAnnounced(api, readRecipient(requester), []);
  });
}

/** The customer cancels as the customer does and the receptionist was told of the creation and the cancellation only. */
async function expectCancelledOnly(
  api: APIRequestContext,
  who: { customer: SignedInCustomer; desk: NotifiedDesk; bookingId: string }
): Promise<void> {
  const cancelled = await sendBookingCancel(
    { api, token: who.customer.accessToken },
    who.bookingId
  );
  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);
  await expectAnnounced(api, who.desk, {
    bookingId: who.bookingId,
    types: ['BOOKING_CREATED', 'BOOKING_CANCELLED'],
  });
}

test('B-16 AC-7: a change refused with 422 stores no event @BKG-EVT-001 @BKG-INV-002', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const booking = await bookAtHotelOf(api, { customer, desk });
  const moved = buildHotelStay(desk.hotel, NOTIFIED_MOVED_TO_TODAY, NOTIFIED_NIGHTS);

  const refused = await sendBookingChange(
    { api, token: customer.accessToken },
    booking.id,
    buildChangeBody(buildBookingBody(desk.room.id, moved, { guests: ROOM_CAPACITY + 1 }))
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('guests');
  await expectCancelledOnly(api, { customer, desk, bookingId: booking.id });
});

test('B-16 AC-7: a change refused with 409 stores no event @BKG-EVT-001 @BKG-INV-001', async ({
  api,
  made,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const booking = await bookAtHotelOf(api, { customer, desk });
  const rival = await createCustomerWithPhone(api, made);
  const moved = buildHotelStay(desk.hotel, NOTIFIED_MOVED_TO_TODAY, NOTIFIED_NIGHTS);
  await createBooking(api, rival.accessToken, buildBookingBody(desk.room.id, moved));

  const refused = await sendBookingChange(
    { api, token: customer.accessToken },
    booking.id,
    buildChangeBody(buildBookingBody(desk.room.id, moved))
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  await expectCancelledOnly(api, { customer, desk, bookingId: booking.id });
});

test('B-16 AC-7: a second cancellation refused with 409 stores no second event @BKG-EVT-001 @BKG-LC-002', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const booking = await bookAtHotelOf(api, { customer, desk });
  await expectCancelledOnly(api, { customer, desk, bookingId: booking.id });

  const second = await sendBookingCancel({ api, token: customer.accessToken }, booking.id);

  expect(second.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(second)).rule).toBe(RuleId.BkgLc002);
  await expectAnnounced(api, desk, {
    bookingId: booking.id,
    types: ['BOOKING_CREATED', 'BOOKING_CANCELLED'],
  });
});

test('B-19 AC-6: a rejection refused with 422 for lacking a reason stores no event @BKG-EVT-001 @BKG-LC-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const bookingId = await createStayInState(api, desk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });

  const refused = await sendDeskAnswer(
    api,
    { token: desk.token, bookingId, answer: DeskAnswer.Reject },
    { body: {} }
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('reason');
  await expectDeskAnswered(
    await sendDeskAnswer(api, { token: desk.token, bookingId, answer: DeskAnswer.Confirm })
  );
  await expectAnnounced(api, readRecipient(customer), { bookingId, types: ['BOOKING_CONFIRMED'] });
});

test('B-19 AC-6: a second confirmation refused with 409 stores no second event @BKG-EVT-001 @BKG-LC-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const bookingId = await createStayInState(api, desk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  await expectDeskAnswered(
    await sendDeskAnswer(api, { token: desk.token, bookingId, answer: DeskAnswer.Confirm })
  );

  const second = await sendDeskAnswer(api, {
    token: desk.token,
    bookingId,
    answer: DeskAnswer.Confirm,
  });

  expect(second.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(second)).rule).toBe(RuleId.BkgLc001);
  await expectAnnounced(api, readRecipient(customer), { bookingId, types: ['BOOKING_CONFIRMED'] });
});

test('B-20 AC-6: a desk change refused with 422 stores no event @BKG-EVT-001 @BKG-INV-002', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const bookingId = await createStayInState(api, desk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
  });

  const refused = await sendDeskChange(
    api,
    { token: desk.token, bookingId },
    buildDeskChange(desk, {
      fromToday: NOTIFIED_MOVED_TO_TODAY,
      nights: 1,
      guests: ROOM_CAPACITY + 1,
    })
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('guests');
  const cancelled = await sendDeskCancel(api, { token: desk.token, bookingId });
  expect(cancelled.status(), await cancelled.text()).toBe(HttpStatus.Ok);
  await expectAnnounced(api, readRecipient(customer), { bookingId, types: ['BOOKING_CANCELLED'] });
});
