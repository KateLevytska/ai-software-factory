import { buildTextOfLength } from '../support/registration.ts';
import {
  createStayInState,
  DeskAnswer,
  expectDeskAnswered,
  sendDeskAnswer,
} from '../support/desk-answers.ts';
import { expectDeskBooking } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

test.describe.configure({ timeout: 30_000 });

const REASON_LIMIT = PRODUCT_CONFIG.fields.longTextMaxLength;

/** A rejection the server must refuse: what is sent as the reason. */
const BAD_REASONS = [
  { name: 'no reason', options: { body: {} } },
  { name: 'an empty reason', options: { reason: '' } },
  { name: 'a blank reason', options: { reason: '   ' } },
  {
    name: `a reason of ${REASON_LIMIT + 1} characters`,
    options: { reason: buildTextOfLength(REASON_LIMIT + 1) },
  },
];

for (const row of BAD_REASONS)
  test(`B-19 AC-2: a rejection with ${row.name} is 422 at reason and the booking stays @BKG-LC-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const bookingId = await createStayInState(api, frontDesk, {
      customerId: customer.user.id,
      status: StoredStatus.Requested,
    });

    const response = await sendDeskAnswer(
      api,
      { token: frontDesk.token, bookingId, answer: DeskAnswer.Reject },
      row.options
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('reason');
    const booking = await expectDeskBooking(api, frontDesk.token, bookingId);
    expect(booking.status).toBe('REQUESTED');
    expect(booking.rejectionReason).toBeNull();
  });

test('B-19 AC-2: a reason of exactly the limit is accepted and kept whole @BKG-LC-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  const reason = buildTextOfLength(REASON_LIMIT);
  expect(reason).toHaveLength(REASON_LIMIT);

  const response = await sendDeskAnswer(
    api,
    { token: frontDesk.token, bookingId, answer: DeskAnswer.Reject },
    { reason }
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  const answered = await expectDeskAnswered(response);
  expect(answered.status).toBe('REJECTED');
  expect(answered.rejectionReason).toBe(reason);
});
