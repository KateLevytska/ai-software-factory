import {
  createStayInState,
  DeskAnswer,
  expectDeskAnswered,
  sendDeskAnswer,
  STATE_AFTER_ANSWER,
} from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { hasStatus, HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

test.describe.configure({ timeout: 30_000 });

/** A booking in a state the answer is not allowed from; `shown` is the state the desk reads it in. */
interface RefusedAnswerRow {
  answer: DeskAnswer;
  status: StoredStatus;
  ended?: boolean;
  shown: string;
}

const REFUSED_ANSWER_ROWS: RefusedAnswerRow[] = [
  { answer: DeskAnswer.RequestCall, status: StoredStatus.Confirmed, shown: 'CONFIRMED' },
  { answer: DeskAnswer.Reject, status: StoredStatus.Confirmed, shown: 'CONFIRMED' },
  ...Object.values(DeskAnswer).flatMap(answer => [
    { answer, status: StoredStatus.Rejected, shown: 'REJECTED' },
    { answer, status: StoredStatus.Cancelled, shown: 'CANCELLED' },
    { answer, status: StoredStatus.Confirmed, ended: true, shown: 'COMPLETED' },
  ]),
];

for (const row of REFUSED_ANSWER_ROWS)
  test(`B-19 AC-4: ${row.answer} of a ${row.shown} booking is 409 naming BKG-LC-001 and the booking stays @BKG-LC-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const bookingId = await createStayInState(api, frontDesk, {
      customerId: customer.user.id,
      status: row.status,
      ended: row.ended,
    });
    const before = await expectDeskBooking(api, frontDesk.token, bookingId);
    expect(before.status).toBe(row.shown);

    const response = await sendDeskAnswer(
      api,
      { token: frontDesk.token, bookingId, answer: row.answer },
      { reason: DESK_REJECTION_REASON }
    );

    expect(response.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(response)).rule).toBe(RuleId.BkgLc001);
    const after = await expectDeskBooking(api, frontDesk.token, bookingId);
    expect(after.status).toBe(row.shown);
    expect(after.rejectionReason).toBe(before.rejectionReason);
  });

test('B-19 AC-4: of a confirm and a reject sent together to one REQUESTED booking, the later is 409 @BKG-LC-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const bookingId = await createStayInState(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Requested,
  });
  const answers = [DeskAnswer.Confirm, DeskAnswer.Reject];

  const responses = await Promise.all(
    answers.map(answer =>
      sendDeskAnswer(
        api,
        { token: frontDesk.token, bookingId, answer },
        { reason: DESK_REJECTION_REASON }
      )
    )
  );

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    HttpStatus.Conflict,
  ]);
  const winnerIndex = responses.findIndex(response => hasStatus(response, HttpStatus.Ok));
  const winner = answers[winnerIndex]!;
  const refused = responses[1 - winnerIndex]!;
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc001);
  expect((await expectDeskAnswered(responses[winnerIndex]!)).status).toBe(
    STATE_AFTER_ANSWER[winner]
  );
  expect((await expectDeskBooking(api, frontDesk.token, bookingId)).status).toBe(
    STATE_AFTER_ANSWER[winner]
  );
});
