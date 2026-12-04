import { mergeTests, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { AccountRole } from '../support/accounts.ts';
import { createInvitation } from '../support/invitation.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { buildOtherCode } from '../support/registration.ts';
import { CODE_STEP_TEXT } from '../support/register-texts.ts';
import type { HotelDesk } from '../support/hotels.ts';
import { setViewport, ALL_VIEWPORTS } from '../support/viewports.ts';
import { InvitationPage } from './invitation.page.ts';
import type { APIRequestContext } from '@playwright/test';

const test = mergeTests(browser, hotels);

enum InvitationState {
  Empty = 'the empty form',
  FieldErrors = 'the form with all fields in error',
  WrongCode = 'the form with a wrong code',
  NewCode = 'the form after a new code was sent',
}

/** Brings the page into the state, from a fresh `/invitation`. */
async function openInvitationState(
  visit: { page: Page; api: APIRequestContext; desk: HotelDesk },
  state: InvitationState
): Promise<void> {
  const invitation = new InvitationPage(visit.page);
  await invitation.open();
  if (state === InvitationState.FieldErrors) {
    await invitation.openAndLeaveEveryField();
    await expect(visit.page.getByRole('alert').first()).toBeVisible();
  }
  if (state === InvitationState.WrongCode) {
    const form = await createInvitation(visit.api, visit.desk, { role: AccountRole.Admin });
    await invitation.accept({ ...form, code: buildOtherCode(form.code) });
    await expect(invitation.locateAlert(CODE_STEP_TEXT.wrongCode)).toBeVisible();
  }
  if (state === InvitationState.NewCode) {
    const form = await createInvitation(visit.api, visit.desk, { role: AccountRole.Admin });
    await invitation.email.fill(form.email);
    await invitation.codeStep.resend.click();
    await expect(invitation.codeStep.notice).toBeVisible();
  }
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(InvitationState)) {
    test(`F-18 AC-3: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      desk,
    }) => {
      await setViewport(page, width);
      await openInvitationState({ page, api, desk }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
