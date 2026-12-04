import { readBooking } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import {
  createStayInState,
  DeskAnswer,
  expectDeskAnswered,
  sendDeskAnswer,
  STATE_AFTER_ANSWER,
} from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { StoredStatus, fetchFreeRooms, listOfferIds } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus } from '../support/http.ts';

test.describe.configure({ timeout: 30_000 });

/** The moves the desk makes (BKG-LC-001): the answer, the state it starts from and what it leads to. */
const ANSWER_ROWS = [
  { answer: DeskAnswer.Confirm, from: StoredStatus.Requested },
  { answer: DeskAnswer.Confirm, from: StoredStatus.NeedsCall },
  { answer: DeskAnswer.RequestCall, from: StoredStatus.Requested },
  { answer: DeskAnswer.Reject, from: StoredStatus.Requested },
  { answer: DeskAnswer.Reject, from: StoredStatus.NeedsCall },
];

for (const row of ANSWER_ROWS)
  test(`B-19 AC-1: ${row.answer} puts a ${row.from} booking into ${STATE_AFTER_ANSWER[row.answer]} @BKG-LC-001 @BKG-DESK-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const bookingId = await createStayInState(api, frontDesk, {
      customerId: customer.user.id,
      status: row.from,
    });
    const reason = row.answer === DeskAnswer.Reject ? DESK_REJECTION_REASON : undefined;

    const response = await sendDeskAnswer(
      api,
      { token: frontDesk.token, bookingId, answer: row.answer },
      { reason }
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    const answered = await expectDeskAnswered(response);
    expect(answered.id).toBe(bookingId);
    expect(answered.status).toBe(STATE_AFTER_ANSWER[row.answer]);
    expect(answered.rejectionReason).toBe(reason ?? null);
    expect((await expectDeskBooking(api, frontDesk.token, bookingId)).status).toBe(
      STATE_AFTER_ANSWER[row.answer]
    );
    expect((await readBooking(api, customer.accessToken, bookingId)).status).toBe(
      STATE_AFTER_ANSWER[row.answer]
    );
  });

test('B-19 AC-3: after a rejection the room is offered for the stay again @BKG-INV-001 @BKG-LC-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  const stay = buildStay({ timeZone: frontDesk.hotel.timeZone, fromToday: 20, nights: 2 });
  const before = await fetchFreeRooms(api, frontDesk.hotel.id, stay);
  expect(before.response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(before.offers)).not.toContain(frontDesk.room.id);

  const response = await sendDeskAnswer(
    api,
    { token: frontDesk.token, bookingId, answer: DeskAnswer.Reject },
    { reason: DESK_REJECTION_REASON }
  );
  await expectDeskAnswered(response);

  const after = await fetchFreeRooms(api, frontDesk.hotel.id, stay);
  expect(after.response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(after.offers)).toContain(frontDesk.room.id);
});

test("B-19 AC-3: the customer's booking shows the reason of the rejection @BKG-LC-001", async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.NeedsCall,
  });

  const response = await sendDeskAnswer(
    api,
    { token: frontDesk.token, bookingId, answer: DeskAnswer.Reject },
    { reason: DESK_REJECTION_REASON }
  );
  expect(response.status()).toBe(HttpStatus.Ok);

  const seen = await readBooking(api, customer.accessToken, bookingId);
  expect(seen.status).toBe('REJECTED');
  expect(seen.rejectionReason).toBe(DESK_REJECTION_REASON);
});
