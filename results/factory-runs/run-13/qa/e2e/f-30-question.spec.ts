import type { APIRequestContext } from '@playwright/test';
import { ANSWER_FORMS, CloseWay } from '../support/desk-answers-texts.ts';
import { readStateWord } from '../support/reception-texts.ts';
import { DeskAnswer } from '../support/desk-answers.ts';
import { DESK_REJECTION_REASON, expectDeskBooking } from '../support/desk.ts';
import { expect, test, type OpenDesk } from '../support/fixtures/desk-browser.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import type { ApiRequest } from '../support/network.ts';

const ANSWER_PATH = /\/desk\/bookings\/[^/]+\/(confirm|request-call|reject)$/;

/** The question was closed or is open, and nothing was answered: the card still waits, no answer was sent, the booking is REQUESTED. */
async function expectUnanswered(
  opened: OpenDesk,
  seen: { requests: ApiRequest[]; api: APIRequestContext; token: string }
): Promise<void> {
  await expect(opened.desk.locateState(opened.booking, readStateWord('REQUESTED'))).toBeVisible();
  expect(seen.requests.filter(request => ANSWER_PATH.test(request.path))).toEqual([]);
  const stored = await expectDeskBooking(seen.api, seen.token, opened.booking.id);
  expect(stored.status).toBe('REQUESTED');
}

for (const answer of Object.values(DeskAnswer)) {
  const form = ANSWER_FORMS[answer];

  test(`F-30 AC-2: «${form.action}» asks first and names the guest @BKG-DESK-001`, async ({
    openDesk,
    requests,
    api,
    frontDesk,
  }) => {
    const opened = await openDesk(StoredStatus.Requested);
    await opened.desk.openQuestion(opened.booking, form);
    await expect(opened.desk.locateDialog(form)).toContainText(
      `${opened.booking.firstName} ${opened.booking.lastName}`
    );
    await expectUnanswered(opened, { requests, api, token: frontDesk.token });
  });

  for (const way of Object.values(CloseWay)) {
    test(`F-30 AC-2: closing the question of «${form.action}» with ${way} sends nothing`, async ({
      openDesk,
      requests,
      api,
      frontDesk,
    }) => {
      const opened = await openDesk(StoredStatus.Requested);
      await opened.desk.openQuestion(opened.booking, form);
      // a typed reason makes a submit possible, so a close that sent it would leave a trace
      if (answer === DeskAnswer.Reject)
        await opened.desk.locateReasonField(form).fill(DESK_REJECTION_REASON);
      await opened.desk.closeQuestion(form, way);
      await expectUnanswered(opened, { requests, api, token: frontDesk.token });
    });
  }
}
