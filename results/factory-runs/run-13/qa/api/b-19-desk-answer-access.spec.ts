import { AccountRole, generateUnknownId } from '../support/accounts.ts';
import { createStayInState, DeskAnswer, sendDeskAnswer } from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

test.describe.configure({ timeout: 30_000 });

const ANSWERS = Object.values(DeskAnswer);
const ANSWER_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Admin];

for (const answer of ANSWERS) {
  for (const row of NO_SESSION_ROWS)
    test(`B-19 AC-5: ${answer} with ${row.name} is 401 and the booking stays @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const bookingId = await createStayInState(api, frontDesk, {
        customerId: customer.user.id,
        status: StoredStatus.Requested,
      });
      const token = await row.buildToken(api, made);

      const response = await sendDeskAnswer(
        api,
        { token, bookingId, answer },
        { reason: DESK_REJECTION_REASON }
      );

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      expect((await expectDeskBooking(api, frontDesk.token, bookingId)).status).toBe('REQUESTED');
    });

  for (const role of ANSWER_FORBIDDEN_ROLES)
    test(`B-19 AC-5: ${answer} as a ${role} is 403 and the booking stays @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const bookingId = await createStayInState(api, frontDesk, {
        customerId: customer.user.id,
        status: StoredStatus.Requested,
      });
      const caller = await createSignedInUser(api, made, role);

      const response = await sendDeskAnswer(
        api,
        { token: caller.token, bookingId, answer },
        { reason: DESK_REJECTION_REASON }
      );

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
      expect((await expectDeskBooking(api, frontDesk.token, bookingId)).status).toBe('REQUESTED');
    });

  test(`B-19 AC-5: ${answer} of a booking of another hotel is 404 and the booking stays @BKG-AUTH-001 @BKG-DESK-001`, async ({
    api,
    customer,
    frontDesk,
    otherDesk,
  }) => {
    const foreignId = await createStayInState(api, otherDesk, {
      customerId: customer.user.id,
      status: StoredStatus.Requested,
    });

    const response = await sendDeskAnswer(
      api,
      { token: frontDesk.token, bookingId: foreignId, answer },
      { reason: DESK_REJECTION_REASON }
    );

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
    const foreign = await expectDeskBooking(api, otherDesk.token, foreignId);
    expect(foreign.status).toBe('REQUESTED');
    expect(foreign.rejectionReason).toBeNull();
  });
}

test('B-19 AC-5: a booking nobody has is 404 @BKG-AUTH-001', async ({ api, frontDesk }) => {
  const response = await sendDeskAnswer(
    api,
    { token: frontDesk.token, bookingId: generateUnknownId(), answer: DeskAnswer.Confirm },
    {}
  );

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});
