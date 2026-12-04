import { ANSWER_FORMS, DESK_ANSWER_TEXT } from '../support/desk-answers-texts.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { DeskAnswer, submitDeskAnswer } from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { expect, test as base, type OpenDesk } from '../support/fixtures/desk-browser.ts';
import { StoredStatus } from '../support/free-rooms.ts';

/** `stale`: a desk whose page shows a waiting booking that someone else has confirmed since: its card is out of date. */
const test = base.extend<{ stale: OpenDesk }>({
  stale: async ({ openDesk, api, frontDesk }, use) => {
    const opened = await openDesk(StoredStatus.Requested);
    await expect(opened.desk.locateState(opened.booking, readStateWord('REQUESTED'))).toBeVisible();
    await submitDeskAnswer(api, {
      token: frontDesk.token,
      bookingId: opened.booking.id,
      answer: DeskAnswer.Confirm,
    });
    await use(opened);
  },
});

for (const answer of Object.values(DeskAnswer)) {
  const form = ANSWER_FORMS[answer];
  const reason = answer === DeskAnswer.Reject ? DESK_REJECTION_REASON : undefined;

  test(`F-30 AC-4: «${form.action}» of a booking someone confirmed meanwhile says it has changed and closes the question @BKG-LC-001`, async ({
    stale: { desk, booking },
  }) => {
    await desk.answer(booking, answer, reason);
    await expect(desk.locateConflictToast()).toContainText(DESK_ANSWER_TEXT.conflictTitle);
    await expect(desk.locateDialog(form)).toBeHidden();
  });

  test(`F-30 AC-4: after the 409 of «${form.action}» the card is read again and shows the booking as it is @BKG-LC-001`, async ({
    stale: { desk, booking },
    api,
    frontDesk,
  }) => {
    await desk.answer(booking, answer, reason);
    await expect(desk.locateState(booking, readStateWord('CONFIRMED'))).toBeVisible();
    await expect(desk.locateState(booking, readStateWord('REQUESTED'))).toHaveCount(0);
    await expect(desk.locateConfirmButton(booking)).toHaveCount(0);
    const stored = await expectDeskBooking(api, frontDesk.token, booking.id);
    expect(stored.status).toBe('CONFIRMED');
    expect(stored.rejectionReason).toBeNull();
  });
}

test('F-30 AC-4: a booking someone rejected meanwhile is read again as rejected @BKG-LC-001', async ({
  openDesk,
  api,
  frontDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.Requested);
  await expect(desk.locateState(booking, readStateWord('REQUESTED'))).toBeVisible();
  await submitDeskAnswer(
    api,
    { token: frontDesk.token, bookingId: booking.id, answer: DeskAnswer.Reject },
    { reason: DESK_REJECTION_REASON }
  );

  await desk.answer(booking, DeskAnswer.Confirm);

  await expect(desk.locateConflictToast()).toBeVisible();
  await expect(desk.locateState(booking, readStateWord('REJECTED'))).toBeVisible();
  await expect(desk.locateConfirmButton(booking)).toHaveCount(0);
  expect((await expectDeskBooking(api, frontDesk.token, booking.id)).status).toBe('REJECTED');
});
