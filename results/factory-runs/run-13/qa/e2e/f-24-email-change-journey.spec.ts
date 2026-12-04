import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, generateEmail, readSession } from '../support/accounts.ts';
import { buildChangedToastText } from '../support/email-change-texts.ts';
import { readEmailChangeCode, readProfile } from '../support/profile.ts';
import { buildOtherCode } from '../support/registration.ts';
import { EmailChangePage } from './email-change.page.ts';
import { HeaderPage } from './header.page.ts';

test('F-24 AC-1: with the right code the profile shows the new e-mail and no longer the former one', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.changeTo(api, newEmail);

  await expect(change.locateProfileEmail(newEmail)).toBeVisible();
  await expect(change.locateProfileEmail(session.user.email)).toHaveCount(0);
});

test('F-24 AC-1: with the right code the user menu shows the new e-mail', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  const header = new HeaderPage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.changeTo(api, newEmail);
  await expect(change.locateProfileEmail(newEmail)).toBeVisible();
  await header.openUserMenu();

  await expect(header.locateMenuLine(newEmail)).toBeVisible();
  await expect(header.locateMenuLine(session.user.email)).toHaveCount(0);
});

test('F-24 AC-1: the right code closes the dialog and announces the new e-mail in a toast', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.changeTo(api, newEmail);

  await expect(change.toast).toContainText(buildChangedToastText(newEmail));
  await expect(change.dialog).toBeHidden();
});

test('F-24 AC-1: the new e-mail is stored — a reload shows it and the account reads it', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.changeTo(api, newEmail);
  await expect(change.locateProfileEmail(newEmail)).toBeVisible();
  await page.reload();

  await expect(change.locateProfileEmail(newEmail)).toBeVisible();
  await expect(change.locateProfileEmail(session.user.email)).toHaveCount(0);
  expect((await readProfile(api, session.accessToken)).email).toBe(newEmail);
});

test('F-24 AC-1: until the code is entered the profile and the account keep the former e-mail', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);

  await expect(change.locateProfileEmail(session.user.email)).toBeVisible();
  await expect(change.locateProfileEmail(newEmail)).toHaveCount(0);
  expect((await readProfile(api, session.accessToken)).email).toBe(session.user.email);
});

test('F-24 AC-1: after a wrong code the profile and the user menu still show the former e-mail', async ({
  page,
  api,
  made,
}) => {
  const change = new EmailChangePage(page);
  const header = new HeaderPage(page);
  const session = await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.sendNewEmail(newEmail);
  await change.enterCode(buildOtherCode(await readEmailChangeCode(api, newEmail)));
  await expect(change.codeStep.error).toBeVisible();
  await change.close.click();
  await expect(change.dialog).toBeHidden();

  await change.expectEmailUnchanged(header, { former: session.user.email, attempted: newEmail });
});

test('F-24 AC-1: the change reaches only the account of the person who made it @BKG-AUTH-001', async ({
  page,
  api,
  made,
}) => {
  const other = await createTestUser(api, made, { role: AccountRole.Customer });
  const change = new EmailChangePage(page);
  await change.openAsCustomer({ api, made });
  const newEmail = generateEmail();
  await change.changeTo(api, newEmail);
  await expect(change.locateProfileEmail(newEmail)).toBeVisible();

  expect((await readProfile(api, readSession(other).accessToken)).email).toBe(other.email);
});
