import { mergeTests } from '@playwright/test';
import {
  AccountRole,
  createTestUser,
  generateEmail,
  joinEmail,
  sendSignIn,
} from '../support/accounts.ts';
import { expect, test as base } from '../support/fixtures.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  createEmailChangeCode,
  createSignedInCustomer,
  listEmailChangeEmails,
  NO_SESSION_ROWS,
  readProfile,
  sendEmailChangeConfirmation,
  sendEmailChangeRequest,
  sendProfileRequest,
} from '../support/profile.ts';
import type { Profile } from '../support/profile.ts';
import { buildEmailAtLength } from '../support/registration.ts';

const test = mergeTests(base, lockout);

const EMAIL_MAX = PRODUCT_CONFIG.accounts.email.maxLength;
const CHANGE_CODE_DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;

const MALFORMED_REQUESTS = [
  { name: 'an e-mail with no dot in the domain', data: { email: joinEmail('guest', 'hotel') } },
  { name: 'an e-mail with no at sign', data: { email: 'guest.hotel.ua' } },
  { name: 'an empty e-mail', data: { email: '' } },
  { name: 'no e-mail at all', data: {} },
];

test('B-08 AC-1: a request is answered 204 and the code goes to the new e-mail', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();

  const response = await sendEmailChangeRequest(api, accessToken, { email: newEmail });
  const sent = await listEmailChangeEmails(api, newEmail);

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await response.text()).toBe('');
  expect(sent).toHaveLength(1);
  expect(sent[0]?.code).toMatch(new RegExp(`^\\d{${CHANGE_CODE_DIGITS}}$`));
});

test('B-08 AC-1: no code goes to the former e-mail', async ({ api, made }) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();

  const response = await sendEmailChangeRequest(api, accessToken, { email: newEmail });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listEmailChangeEmails(api, newEmail)).toHaveLength(1);
  expect(await listEmailChangeEmails(api, user.email)).toEqual([]);
});

test('B-08 AC-1: GET /me still shows the former e-mail after the request', async ({
  api,
  made,
}) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  await createEmailChangeCode(api, accessToken, generateEmail());

  const response = await sendProfileRequest(api, accessToken);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as Profile).email).toBe(user.email);
});

test('B-08 AC-1: the former e-mail still signs in after the request', async ({ api, made }) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  await createEmailChangeCode(api, accessToken, newEmail);

  const former = await sendSignIn(api, user.email, user.password);
  const requested = await sendSignIn(api, newEmail, user.password);

  expect(former.status()).toBe(HttpStatus.Ok);
  expect(requested.status()).toBe(HttpStatus.Unauthorized);
});

test('B-08 AC-1: a repeated request replaces the code: the first is refused, the second works', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const first = await createEmailChangeCode(api, accessToken, newEmail);
  const second = await createEmailChangeCode(api, accessToken, newEmail);

  const replaced = await sendEmailChangeConfirmation(api, accessToken, { code: first });
  const current = await sendEmailChangeConfirmation(api, accessToken, { code: second });

  expect(second).not.toBe(first);
  expect(replaced.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(replaced))).toEqual(['code']);
  expect(current.status()).toBe(HttpStatus.Ok);
  expect((await readProfile(api, accessToken)).email).toBe(newEmail);
});

test('B-08 AC-1: a repeated request for another e-mail replaces the first one', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const firstEmail = generateEmail();
  const secondEmail = generateEmail();
  const firstCode = await createEmailChangeCode(api, accessToken, firstEmail);
  const secondCode = await createEmailChangeCode(api, accessToken, secondEmail);

  const replaced = await sendEmailChangeConfirmation(api, accessToken, { code: firstCode });
  const current = await sendEmailChangeConfirmation(api, accessToken, { code: secondCode });

  expect(secondCode).not.toBe(firstCode);
  expect(replaced.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(replaced))).toEqual(['code']);
  expect(current.status()).toBe(HttpStatus.Ok);
  expect((await readProfile(api, accessToken)).email).toBe(secondEmail);
});

for (const row of MALFORMED_REQUESTS)
  test(`B-08 AC-3: ${row.name} is answered 422 with the field email @BKG-AUTH-002`, async ({
    api,
    made,
  }) => {
    const { user, accessToken } = await createSignedInCustomer(api, made);

    const response = await sendEmailChangeRequest(api, accessToken, row.data);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['email']);
    expect((await readProfile(api, accessToken)).email).toBe(user.email);
  });

test('B-08 AC-3: an e-mail of exactly the maximum length is accepted @BKG-AUTH-002', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const newEmail = buildEmailAtLength(EMAIL_MAX);
  expect(newEmail).toHaveLength(EMAIL_MAX);

  const response = await sendEmailChangeRequest(api, accessToken, { email: newEmail });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listEmailChangeEmails(api, newEmail)).toHaveLength(1);
});

test('B-08 AC-3: an e-mail one character over the maximum is answered 422 with the field email @BKG-AUTH-002', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const newEmail = buildEmailAtLength(EMAIL_MAX + 1);
  expect(newEmail).toHaveLength(EMAIL_MAX + 1);

  const response = await sendEmailChangeRequest(api, accessToken, { email: newEmail });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-08 AC-3: an e-mail that has an account is answered 409 with the field email', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const taken = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendEmailChangeRequest(api, accessToken, { email: taken.email });

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});

test('B-08 AC-3: an e-mail that has an account gets no code', async ({ api, made }) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const taken = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendEmailChangeRequest(api, accessToken, { email: taken.email });

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(await listEmailChangeEmails(api, taken.email)).toEqual([]);
});

for (const row of NO_SESSION_ROWS)
  test(`B-08 AC-4: a request with ${row.name} is answered 401 and sends no code`, async ({
    api,
    made,
  }) => {
    const token = await row.buildToken(api, made);
    const newEmail = generateEmail();

    const response = await sendEmailChangeRequest(api, token, { email: newEmail });

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    expect(await listEmailChangeEmails(api, newEmail)).toEqual([]);
  });
