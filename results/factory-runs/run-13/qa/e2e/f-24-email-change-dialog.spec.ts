import { expect, test } from '../support/fixtures/browser.ts';
import { generateEmail } from '../support/accounts.ts';
import { recordApiRequests } from '../support/network.ts';
import { listEmailChangeEmails, readProfile, waitForResentCode } from '../support/profile.ts';
import { buildCodeSentText, buildResentText } from '../support/register-texts.ts';
import { EmailChangePage } from './email-change.page.ts';
import { HeaderPage } from './header.page.ts';

const REQUEST_PATH = '/me/email-change';
const EMAIL_CHANGE_CONFIRM_PATH = '/me/email-change/confirm';

const DIALOG_STEPS = [
  {
    name: 'the e-mail step',
    reach: async (change: EmailChangePage, address: string) => {
      await change.open();
      await change.enterEmail(address);
    },
    expectedRequests: [] as string[],
  },
  {
    name: 'the code step',
    reach: (change: EmailChangePage, address: string) => change.sendNewEmail(address),
    expectedRequests: [`POST ${REQUEST_PATH}`],
  },
];

const CLOSINGS = [
  { name: 'Скасувати', close: (change: EmailChangePage) => change.cancel.click() },
  { name: '×', close: (change: EmailChangePage) => change.close.click() },
  { name: 'Escape', close: (change: EmailChangePage) => change.dialog.press('Escape') },
];

for (const step of DIALOG_STEPS) {
  for (const closing of CLOSINGS) {
    test(`F-24 AC-3: closing ${step.name} with ${closing.name} changes nothing`, async ({
      page,
      api,
      made,
    }) => {
      const change = new EmailChangePage(page);
      const session = await change.openAsCustomer({ api, made });
      const requests = recordApiRequests(page);
      const newEmail = generateEmail();
      await step.reach(change, newEmail);
      await closing.close(change);
      await expect(change.dialog).toBeHidden();

      await change.expectEmailUnchanged(new HeaderPage(page), {
        former: session.user.email,
        attempted: newEmail,
      });
      expect((await readProfile(api, session.accessToken)).email).toBe(session.user.email);
      const sent = requests.filter(request => request.path.includes(REQUEST_PATH));
      // Closing the first step sends nothing; closing the code step leaves the one request that asked for the code and no confirmation.
      expect(sent.map(request => `${request.method} ${request.path}`)).toEqual(
        step.expectedRequests
      );
      expect(sent.some(request => request.path.endsWith(EMAIL_CHANGE_CONFIRM_PATH))).toBe(false);
    });
  }
}

test('F-24 AC-3: closing the first step sends no code to the address typed', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.open();
  await change.enterEmail(newEmail);
  await change.cancel.click();
  await expect(change.dialog).toBeHidden();

  await expect.poll(() => listEmailChangeEmails(api, newEmail)).toEqual([]);
});

test('F-24 AC-3: the code step names the e-mail entered', async ({ page, api, made }) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);

  await expect(change.dialog.getByText(buildCodeSentText(newEmail))).toBeVisible();
});

test('F-24 AC-3: the code step offers a new code and names the e-mail it went to', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);
  await expect(change.dialog.getByText(buildResentText(newEmail))).toHaveCount(0);
  await change.codeStep.resend.click();
  await waitForResentCode(api, newEmail);

  await expect(change.dialog.getByText(buildResentText(newEmail))).toBeVisible();
});

test('F-24 AC-3: the new code changes the e-mail', async ({ page, api, made }) => {
  const change = new EmailChangePage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);
  await change.codeStep.resend.click();
  await change.enterCode(await waitForResentCode(api, newEmail));

  await expect(change.locateProfileEmail(newEmail)).toBeVisible();
  await expect(change.locateProfileEmail(session.user.email)).toHaveCount(0);
});
