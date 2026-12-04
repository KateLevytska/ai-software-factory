import { ANSWER_FORMS, ANSWER_TOASTS } from '../support/desk-answers-texts.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { DeskAnswer, STATE_AFTER_ANSWER } from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { expect, test } from '../support/fixtures/desk-browser.ts';
import { StoredStatus } from '../support/free-rooms.ts';

const NEW_STATE_ROWS = [
  { answer: DeskAnswer.Confirm, rule: '@BKG-DESK-001', reason: undefined },
  { answer: DeskAnswer.RequestCall, rule: '@BKG-LC-001', reason: undefined },
  { answer: DeskAnswer.Reject, rule: '@BKG-LC-001', reason: DESK_REJECTION_REASON },
] as const;

for (const row of NEW_STATE_ROWS) {
  const form = ANSWER_FORMS[row.answer];
  const after = STATE_AFTER_ANSWER[row.answer];

  test(`F-30 AC-2: «${form.action}» shows the card in the new state «${readStateWord(after)}» at once ${row.rule}`, async ({
    openDesk,
  }) => {
    const { desk, booking } = await openDesk(StoredStatus.Requested);
    await desk.answer(booking, row.answer, row.reason);
    await expect(desk.locateState(booking, readStateWord(after))).toBeVisible();
    await expect(desk.locateState(booking, readStateWord('REQUESTED'))).toHaveCount(0);
    await expect(desk.locateDialog(form)).toBeHidden();
  });

  test(`F-30 AC-2: «${form.action}» is stored: the booking is ${after} ${row.rule}`, async ({
    openDesk,
    api,
    frontDesk,
  }) => {
    const { desk, booking } = await openDesk(StoredStatus.Requested);
    await desk.answer(booking, row.answer, row.reason);
    await expect(desk.locateState(booking, readStateWord(after))).toBeVisible();
    const stored = await expectDeskBooking(api, frontDesk.token, booking.id);
    expect(stored.status).toBe(after);
    expect(stored.rejectionReason).toBe(row.reason ?? null);
  });
}

const TOAST_ROWS = [
  {
    answer: DeskAnswer.Confirm,
    title: ANSWER_TOASTS.confirmed,
    rule: '@BKG-DESK-001',
    reason: undefined,
  },
  {
    answer: DeskAnswer.Reject,
    title: ANSWER_TOASTS.rejected,
    rule: '@BKG-LC-001',
    reason: DESK_REJECTION_REASON,
  },
] as const;

for (const row of TOAST_ROWS) {
  test(`F-30 AC-2: «${ANSWER_FORMS[row.answer].action}» is announced by the toast «${row.title}» naming the guest ${row.rule}`, async ({
    openDesk,
  }) => {
    const { desk, booking } = await openDesk(StoredStatus.Requested);
    await desk.answer(booking, row.answer, row.reason);
    const toast = desk.locateToast(row.title);
    await expect(toast).toBeVisible();
    await expect(toast).toContainText(`${booking.firstName} ${booking.lastName}`);
  });
}

test('F-30 AC-2: a booking that was asked for a call is confirmed from its own card @BKG-LC-001', async ({
  openDesk,
  api,
  frontDesk,
}) => {
  const { desk, booking } = await openDesk(StoredStatus.NeedsCall);
  await desk.answer(booking, DeskAnswer.Confirm);
  await expect(desk.locateState(booking, readStateWord('CONFIRMED'))).toBeVisible();
  expect((await expectDeskBooking(api, frontDesk.token, booking.id)).status).toBe('CONFIRMED');
});
