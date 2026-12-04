import type { OpenDesk } from '../support/fixtures/desk-browser.ts';
import {
  ANSWER_TOASTS,
  DESK_ANSWER_TEXT,
  MAX_REASON_CHARS,
  REJECT_FORM,
} from '../support/desk-answers-texts.ts';
import { buildCounter } from '../support/design-system-texts.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { expect, test as base } from '../support/fixtures/desk-browser.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { buildTextOfLength } from '../support/registration.ts';

const BLANK_REASON = '   ';

/** `rejection`: the desk of a new receptionist with the question of rejecting a new waiting booking open. */
const test = base.extend<{ rejection: OpenDesk }>({
  rejection: async ({ openDesk }, use) => {
    const opened = await openDesk(StoredStatus.Requested);
    await opened.desk.openQuestion(opened.booking, REJECT_FORM);
    await use(opened);
  },
});

test('F-30 AC-3: before any input the rejection is disabled, the field shows no error and the counter reads 0 @BKG-LC-001', async ({
  rejection: { desk },
}) => {
  await expect(desk.locateActionButton(REJECT_FORM)).toBeDisabled();
  await expect(desk.locateDialog(REJECT_FORM).getByText(DESK_ANSWER_TEXT.reasonError)).toHaveCount(
    0
  );
  await expect(
    desk.locateDialog(REJECT_FORM).getByText(buildCounter(0), { exact: true })
  ).toBeVisible();
});

test('F-30 AC-3: a reason typed enables the rejection while the field is still focused, and the counter counts it @BKG-LC-001', async ({
  rejection: { desk },
}) => {
  await desk.locateReasonField(REJECT_FORM).pressSequentially(DESK_REJECTION_REASON);
  await expect(desk.locateReasonField(REJECT_FORM)).toBeFocused();
  await expect(desk.locateActionButton(REJECT_FORM)).toBeEnabled();
  await expect(
    desk
      .locateDialog(REJECT_FORM)
      .getByText(buildCounter(DESK_REJECTION_REASON.length), { exact: true })
  ).toBeVisible();
});

test('F-30 AC-3: leaving the reason empty shows what to do, and the rejection stays disabled @BKG-LC-001', async ({
  rejection: { desk },
}) => {
  await desk.locateReasonField(REJECT_FORM).focus();
  await desk.locateReasonField(REJECT_FORM).blur();
  await expect(
    desk.locateDialog(REJECT_FORM).getByText(DESK_ANSWER_TEXT.reasonError)
  ).toBeVisible();
  await expect(desk.locateReasonField(REJECT_FORM)).toHaveAttribute('aria-invalid', 'true');
  await expect(desk.locateActionButton(REJECT_FORM)).toBeDisabled();
});

test('F-30 AC-3: a reason of spaces only is no reason: the rejection stays disabled @BKG-LC-001', async ({
  rejection: { desk },
}) => {
  await desk.locateReasonField(REJECT_FORM).fill(BLANK_REASON);
  await desk.locateReasonField(REJECT_FORM).blur();
  await expect(
    desk.locateDialog(REJECT_FORM).getByText(DESK_ANSWER_TEXT.reasonError)
  ).toBeVisible();
  await expect(desk.locateActionButton(REJECT_FORM)).toBeDisabled();
});

test('F-30 AC-3: a reason erased again disables the rejection @BKG-LC-001', async ({
  rejection: { desk },
}) => {
  await desk.locateReasonField(REJECT_FORM).fill(DESK_REJECTION_REASON);
  await expect(desk.locateActionButton(REJECT_FORM)).toBeEnabled();
  await desk.locateReasonField(REJECT_FORM).fill('');
  await expect(desk.locateActionButton(REJECT_FORM)).toBeDisabled();
});

test('F-30 AC-3: a reason of exactly the limit is accepted and stored whole @BKG-LC-001', async ({
  rejection: { desk, booking },
  api,
  frontDesk,
}) => {
  const reason = buildTextOfLength(MAX_REASON_CHARS);
  expect(reason).toHaveLength(MAX_REASON_CHARS);
  await desk.locateReasonField(REJECT_FORM).fill(reason);
  await expect(
    desk.locateDialog(REJECT_FORM).getByText(buildCounter(MAX_REASON_CHARS), { exact: true })
  ).toBeVisible();
  await desk.locateActionButton(REJECT_FORM).click();
  await expect(desk.locateToast(ANSWER_TOASTS.rejected)).toBeVisible();
  const stored = await expectDeskBooking(api, frontDesk.token, booking.id);
  expect(stored.status).toBe('REJECTED');
  expect(stored.rejectionReason).toBe(reason);
});

test('F-30 AC-3: a reason one character past the limit is not taken: the field keeps the limit', async ({
  rejection: { desk },
}) => {
  await desk.locateReasonField(REJECT_FORM).fill(buildTextOfLength(MAX_REASON_CHARS + 1));
  await expect(desk.locateReasonField(REJECT_FORM)).toHaveValue(
    buildTextOfLength(MAX_REASON_CHARS)
  );
  await expect(
    desk.locateDialog(REJECT_FORM).getByText(buildCounter(MAX_REASON_CHARS), { exact: true })
  ).toBeVisible();
});
