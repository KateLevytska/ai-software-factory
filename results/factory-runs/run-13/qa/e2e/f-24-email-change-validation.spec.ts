import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, generateEmail } from '../support/accounts.ts';
import { EMAIL_CHANGE_TEXT } from '../support/email-change-texts.ts';
import { recordApiRequests } from '../support/network.ts';
import {
  listEmailChangeEmails,
  readEmailChangeCode,
  waitForResentCode,
} from '../support/profile.ts';
import { EMAIL_TOO_LONG, CODE_STEP_TEXT, REGISTER_TEXT } from '../support/register-texts.ts';
import { expectNothingSent } from '../support/invalid-form.ts';
import {
  buildEmailAtLength,
  buildOtherCode,
  LONGEST_EMAIL,
  MALFORMED_EMAILS,
} from '../support/registration.ts';
import { EmailChangePage } from './email-change.page.ts';

function buildReason(email: string): string {
  return email.length > LONGEST_EMAIL ? EMAIL_TOO_LONG : REGISTER_TEXT.emailInvalid;
}

test('F-24 AC-2: the first step shows no reason before anything is typed @BKG-AUTH-002', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  await change.open();

  await expect(change.dialog.getByRole('alert')).toHaveCount(0);
  await expect(change.email).not.toHaveAttribute('aria-invalid', 'true');
});

for (const row of MALFORMED_EMAILS) {
  test(`F-24 AC-2: an e-mail that ${row.name} shows its error at the field @BKG-AUTH-002`, async ({
    page,
    api,
    made,
  }) => {
    const change = new EmailChangePage(page);
    await change.openAsCustomer({ api, made });
    await change.open();
    await change.enterEmail(row.email);

    await expect(change.dialog.getByRole('alert')).toHaveText(buildReason(row.email));
    await expect(change.email).toHaveAttribute('aria-invalid', 'true');
  });

  test(`F-24 AC-2: an e-mail that ${row.name} sends no request @BKG-AUTH-002`, async ({
    page,
    api,
    made,
  }) => {
    const change = new EmailChangePage(page);
    await change.openAsCustomer({ api, made });
    await change.open();
    const requests = recordApiRequests(page);
    await change.enterEmail(row.email);
    await change.email.press('Enter');
    // The action is off while the e-mail is refused (DEF-FLD-10): a broken check would leave «Надіслати» enabled.
    await expect(change.send).toBeDisabled();

    await expectNothingSent({ heading: change.email }, requests, change.codeHeading);
  });
}

test(`F-24 AC-2: an e-mail of exactly ${LONGEST_EMAIL} characters is accepted @BKG-AUTH-002`, async ({
  page,
  api,
  made,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  await change.open();
  await change.enterEmail(email);

  await expect(change.send).toBeEnabled();
  await expect(change.dialog.getByRole('alert')).toHaveCount(0);
});

test('F-24 AC-2: an e-mail that has an account shows the reason at the field', async ({
  page,
  api,
  made,
}) => {
  const owner = await createTestUser(api, made, { role: AccountRole.Customer });
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  await change.open();
  await change.enterEmail(owner.email);
  await change.send.click();

  await expect(change.dialog.getByRole('alert')).toHaveText(EMAIL_CHANGE_TEXT.taken);
  await expect(change.email).toHaveAttribute('aria-invalid', 'true');
  await expect(change.codeHeading).toHaveCount(0);
  await expect.poll(() => listEmailChangeEmails(api, owner.email)).toEqual([]);
});

test('F-24 AC-2: a wrong code shows the reason at the code', async ({ page, api, made }) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);
  await change.enterCode(buildOtherCode(await readEmailChangeCode(api, newEmail)));

  await expect(change.codeStep.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(change.codeStep.cells.first()).toHaveAttribute('aria-invalid', 'true');
  await expect(change.codeHeading).toBeVisible();
  await expect(change.toast).toHaveCount(0);
});

test('F-24 AC-2: a code that a new one has replaced shows the reason at the code', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);
  const earlier = await readEmailChangeCode(api, newEmail);
  await change.codeStep.resend.click();
  await waitForResentCode(api, newEmail);
  await change.enterCode(earlier);

  await expect(change.codeStep.error).toHaveText(CODE_STEP_TEXT.wrongCode);
  await expect(change.codeHeading).toBeVisible();
  await expect(change.toast).toHaveCount(0);
});
