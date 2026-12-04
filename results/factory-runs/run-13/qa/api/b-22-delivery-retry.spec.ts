import { generateEmail } from '../support/accounts.ts';
import {
  sendBookingCreate,
  buildBookingBody,
  buildHotelStay,
  readBooking,
  readBookingBody,
} from '../support/bookings.ts';
import { createStayInState, DeskAnswer, sendDeskAnswer } from '../support/desk-answers.ts';
import { expectDeskBooking } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  expectOneDelivery,
  failDeliveries,
  NOTIFIED_FROM_TODAY,
  NOTIFIED_NIGHTS,
  readRecipient,
  sendDeliveryFailures,
} from '../support/notifications.ts';

const MAX_FAILURES = 5;
const FAILURES_OF_A_TEST = 2;

test('B-22 AC-3: a booking stays saved while its notification to a receptionist fails, and is delivered once in the end @BKG-EVT-001 @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  await failDeliveries(api, { email: desk.email, times: FAILURES_OF_A_TEST });
  const stay = buildHotelStay(desk.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);

  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(desk.room.id, stay)
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const booking = await readBookingBody(response);
  const kept = await readBooking(api, customer.accessToken, booking.id);
  expect(kept).toMatchObject({ id: booking.id, status: 'REQUESTED', ...stay });
  expect((await expectDeskBooking(api, desk.token, booking.id)).status).toBe('REQUESTED');
  await expectOneDelivery(api, desk, {
    bookingId: booking.id,
    type: 'BOOKING_CREATED',
    mails: 1,
  });
});

test('B-22 AC-3: a failing delivery to one receptionist does not keep the other from getting theirs @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const [failing, other] = hotelDesks;
  await failDeliveries(api, { email: failing!.email, times: FAILURES_OF_A_TEST });
  const stay = buildHotelStay(failing!.hotel, NOTIFIED_FROM_TODAY, NOTIFIED_NIGHTS);
  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(failing!.room.id, stay)
  );
  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  const booking = await readBookingBody(response);

  const delivered = await Promise.all(
    [failing!, other!].map(desk =>
      expectOneDelivery(api, desk, { bookingId: booking.id, type: 'BOOKING_CREATED', mails: 1 })
    )
  );

  expect(delivered.map(item => item.bookingId)).toEqual([booking.id, booking.id]);
});

test('B-22 AC-3: the answer of a receptionist stays saved while the customer’s delivery fails, and is delivered once in the end @BKG-EVT-001 @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const bookingId = await createStayInState(api, desk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  await failDeliveries(api, { email: customer.user.email, times: FAILURES_OF_A_TEST });

  const response = await sendDeskAnswer(api, {
    token: desk.token,
    bookingId,
    answer: DeskAnswer.Confirm,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({ id: bookingId, status: 'CONFIRMED' });
  expect((await readBooking(api, customer.accessToken, bookingId)).status).toBe('CONFIRMED');
  await expectOneDelivery(api, readRecipient(customer), {
    bookingId,
    type: 'BOOKING_CONFIRMED',
    mails: 1,
  });
});

for (const times of [0, MAX_FAILURES])
  test(`B-22 AC-3: setting ${times} failures is accepted with 204`, async ({ api }) => {
    const response = await sendDeliveryFailures(api, { email: generateEmail(), times });

    expect(response.status(), await response.text()).toBe(HttpStatus.NoContent);
  });

const REFUSED_FAILURES = [
  {
    name: `more than ${MAX_FAILURES} failures`,
    body: () => ({ email: generateEmail(), times: MAX_FAILURES + 1 }),
    field: 'times',
  },
  {
    name: 'a negative number of failures',
    body: () => ({ email: generateEmail(), times: -1 }),
    field: 'times',
  },
  { name: 'no number of failures', body: () => ({ email: generateEmail() }), field: 'times' },
  { name: 'no address', body: () => ({ times: 1 }), field: 'email' },
];

for (const row of REFUSED_FAILURES)
  test(`B-22 AC-3: setting ${row.name} is refused with 422 at ${row.field}`, async ({ api }) => {
    const response = await sendDeliveryFailures(api, row.body());

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });
