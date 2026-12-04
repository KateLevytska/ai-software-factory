import {
  AccountRole,
  createTestUser,
  generateEmail,
  joinEmail,
  readTestEmailDomain,
} from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  listPasswordResetEmails,
  RESET_CODE_KIND,
  sendPasswordResetRequest,
} from '../support/password-reset.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildEmailAtLength } from '../support/registration.ts';

const RESET_CODE_DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const EMAIL_LIMIT = PRODUCT_CONFIG.accounts.email.maxLength;

const UNUSABLE_EMAILS = [
  { name: 'lacks a top-level domain', buildEmail: () => joinEmail('guest', 'hotel') },
  { name: 'lacks an at sign', buildEmail: () => 'guest.hotel.ua' },
  { name: 'is blank', buildEmail: () => '' },
  {
    name: 'lacks a name before the at sign',
    buildEmail: () => joinEmail('', readTestEmailDomain()),
  },
  {
    name: `is ${EMAIL_LIMIT + 1} characters long`,
    buildEmail: () => buildEmailAtLength(EMAIL_LIMIT + 1),
  },
];

test('B-05 AC-1: an e-mail with an account is answered 204 with no body', async ({ api, made }) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendPasswordResetRequest(api, { email: user.email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await response.text()).toBe('');
});

test('B-05 AC-1: an e-mail without an account is answered exactly as one with an account', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const known = await sendPasswordResetRequest(api, { email: user.email });
  const unknown = await sendPasswordResetRequest(api, { email: generateEmail() });

  expect(unknown.status()).toBe(HttpStatus.NoContent);
  expect(unknown.status()).toBe(known.status());
  expect(await unknown.text()).toBe(await known.text());
  expect(unknown.headers()['content-type']).toBe(known.headers()['content-type']);
});

test(`B-05 AC-1: an e-mail with an account gets one e-mail with a code of ${RESET_CODE_DIGITS} digits`, async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendPasswordResetRequest(api, { email: user.email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  const emails = await listPasswordResetEmails(api, user.email);
  expect(emails).toHaveLength(1);
  expect(emails[0]).toMatchObject({ to: user.email, kind: RESET_CODE_KIND });
  expect(emails[0]?.code).toMatch(new RegExp(`^\\d{${RESET_CODE_DIGITS}}$`));
});

test('B-05 AC-1: an e-mail without an account gets no e-mail', async ({ api }) => {
  const email = generateEmail();

  const response = await sendPasswordResetRequest(api, { email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listPasswordResetEmails(api, email)).toEqual([]);
});

for (const row of UNUSABLE_EMAILS)
  test(`B-05 AC-1: an e-mail that ${row.name} is answered 422 with the field email @BKG-AUTH-002`, async ({
    api,
  }) => {
    const response = await sendPasswordResetRequest(api, { email: row.buildEmail() });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  });

test('B-05 AC-1: a request without an e-mail is answered 422 with the field email @BKG-AUTH-002', async ({
  api,
}) => {
  const response = await sendPasswordResetRequest(api, {});

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test(`B-05 AC-1: an e-mail of exactly ${EMAIL_LIMIT} characters with an account gets its code @BKG-AUTH-002`, async ({
  api,
  made,
}) => {
  const email = buildEmailAtLength(EMAIL_LIMIT);
  expect(email).toHaveLength(EMAIL_LIMIT);
  const user = await createTestUser(api, made, { role: AccountRole.Customer, email });

  const response = await sendPasswordResetRequest(api, { email: user.email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listPasswordResetEmails(api, email)).toHaveLength(1);
});
