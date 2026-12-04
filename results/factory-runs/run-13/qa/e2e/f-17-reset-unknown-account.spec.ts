import type { APIRequestContext } from '@playwright/test';
import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, generateEmail, type Made } from '../support/accounts.ts';
import { buildResetHint } from '../support/password-reset-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { PasswordResetPage } from './password-reset.page.ts';

/** The e-mail of a new customer's account. */
async function createAccountEmail(api: APIRequestContext, made: Made): Promise<string> {
  return (await createTestUser(api, made, { role: AccountRole.Customer })).email;
}

const ACCOUNT_KINDS = [
  { name: 'an account', build: createAccountEmail },
  { name: 'no account', build: (): Promise<string> => Promise.resolve(generateEmail()) },
];

for (const row of ACCOUNT_KINDS) {
  test(`F-17 AC-2: an e-mail with ${row.name} opens the code step with the hint naming the e-mail`, async ({
    page,
    api,
    made,
  }) => {
    const email = await row.build(api, made);
    const reset = new PasswordResetPage(page);
    await reset.open();
    await reset.enterEmailForCode(email);

    await expect(page.getByText(buildResetHint(email))).toBeVisible();
    await expect(reset.code.cells).toHaveCount(PRODUCT_CONFIG.accounts.confirmationCodeDigits);
  });

  test(`F-17 AC-2: an e-mail with ${row.name} shows no error on the code step`, async ({
    page,
    api,
    made,
  }) => {
    const reset = new PasswordResetPage(page);
    await reset.open();
    await reset.enterEmailForCode(await row.build(api, made));

    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('F-17 AC-2: the code step reads the same for an e-mail without an account as for one with', async ({
  page,
  api,
  made,
}) => {
  const known = await createAccountEmail(api, made);
  const unknown = generateEmail();
  const reset = new PasswordResetPage(page);
  await reset.open();
  await reset.enterEmailForCode(known);
  const textWithAccount = (await page.getByRole('main').textContent()) ?? '';

  await reset.open();
  await reset.enterEmailForCode(unknown);

  await expect(page.getByRole('main')).toHaveText(textWithAccount.replaceAll(known, unknown));
});
