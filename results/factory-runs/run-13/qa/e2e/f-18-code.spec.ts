import { mergeTests, type APIRequestContext } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { AccountRole } from '../support/accounts.ts';
import { readStoredSession } from '../support/browser-session.ts';
import { createInvitation, INVITED_LANDINGS } from '../support/invitation.ts';
import { buildOtherCode } from '../support/registration.ts';
import { buildResentText, CODE_STEP_TEXT } from '../support/register-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { listInvitationEmails, readInvitationCode } from '../support/staff.ts';
import { InvitationPage } from './invitation.page.ts';

const test = mergeTests(browser, hotels);

const INVITATION_EMAILS_AFTER_RESEND = 2;
const ADMIN_LANDING = INVITED_LANDINGS[0].landing;

/** Types the e-mail, presses «Повторити» and waits until the stub mailer has sent the new code; returns it. */
async function readNewInvitationCode(
  invitation: InvitationPage,
  api: APIRequestContext,
  email: string
): Promise<string> {
  await invitation.open();
  await invitation.email.fill(email);
  await invitation.codeStep.resend.click();
  await expect
    .poll(async () => (await listInvitationEmails(api, email)).length)
    .toBe(INVITATION_EMAILS_AFTER_RESEND);
  return readInvitationCode(api, email);
}

test('F-18 AC-2: a wrong code shows the reason at the code', async ({ page, api, desk }) => {
  const form = await createInvitation(api, desk, { role: AccountRole.Admin });
  const invitation = new InvitationPage(page);
  await invitation.open();
  await invitation.accept({ ...form, code: buildOtherCode(form.code) });

  await expect(invitation.locateAlert(CODE_STEP_TEXT.wrongCode)).toBeVisible();
  await expect(invitation.codeStep.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(invitation.heading).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Invitation);
  await expect.poll(() => readStoredSession(page)).toBeNull();
});

test('F-18 AC-2: a requested new code is announced with the e-mail it went to', async ({
  page,
  api,
  desk,
}) => {
  const form = await createInvitation(api, desk, { role: AccountRole.Admin });
  const invitation = new InvitationPage(page);
  await readNewInvitationCode(invitation, api, form.email);

  await expect(invitation.codeStep.notice).toContainText(CODE_STEP_TEXT.resentTitle);
  await expect(invitation.codeStep.notice).toContainText(buildResentText(form.email));
});

test('F-18 AC-2: the new code is accepted and signs the invited person in', async ({
  page,
  api,
  desk,
}) => {
  const form = await createInvitation(api, desk, { role: AccountRole.Admin });
  const invitation = new InvitationPage(page);
  const latest = await readNewInvitationCode(invitation, api, form.email);
  await invitation.accept({ ...form, code: latest });

  await expect(page).toHaveURL(ADMIN_LANDING);
});

test('F-18 AC-2: the earlier code is refused after a new one was requested', async ({
  page,
  api,
  desk,
}) => {
  const form = await createInvitation(api, desk, { role: AccountRole.Admin });
  const invitation = new InvitationPage(page);
  const latest = await readNewInvitationCode(invitation, api, form.email);
  expect(latest).not.toBe(form.code);
  await invitation.accept(form);

  await expect(invitation.locateAlert(CODE_STEP_TEXT.wrongCode)).toBeVisible();
  await expect(invitation.heading).toBeVisible();
  await expect(page).toHaveURL(AppRoute.Invitation);
});
