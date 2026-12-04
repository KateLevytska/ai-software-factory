import { mergeTests } from '@playwright/test';
import type { APIResponse } from '@playwright/test';
import { AccountRole, createTestUser, generateEmail, sendSignIn } from '../support/accounts.ts';
import type { Made, Session } from '../support/accounts.ts';
import { buildInstantAfterSeconds, readNowInstant } from '../support/dates.ts';
import { expect, test as base } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import type { TestClockControl } from '../support/fixtures/clock.ts';
import { test as lockout } from '../support/fixtures/lockout.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { buildUnissuedCode } from '../support/password-reset.ts';
import {
  changeEmail,
  createEmailChangeCode,
  createSignedInCustomer,
  NO_SESSION_ROWS,
  readProfile,
  sendEmailChangeConfirmation,
  sendProfileRequest,
} from '../support/profile.ts';
import type { Profile } from '../support/profile.ts';
import { buildOtherCode, CODE_VALIDITY_SECONDS } from '../support/registration.ts';
import type { APIRequestContext } from '@playwright/test';

// One file, one worker: the clock tests below move the product's clock, and a code another worker's
// test is using would expire under it.
const test = mergeTests(base, lockout, clockFixture);

const CONCURRENT_CHANGES = 3;

const MALFORMED_CHANGE_CODES = [
  { name: 'has one digit missing', build: () => buildUnissuedCode().slice(1) },
  { name: 'has one digit too many', build: () => `${buildUnissuedCode()}0` },
  { name: 'has letters instead of digits', build: () => 'abcdef' },
];

/**
 * Fixes the product's clock at one instant, asks for a code there, moves the clock `afterSeconds`
 * later and sends the right code; returns the answer, the account's access token, its former
 * e-mail and the new one.
 */
async function changeAfterSeconds(
  fixtures: { api: APIRequestContext; made: Made; clock: TestClockControl },
  afterSeconds: number
): Promise<{ response: APIResponse; accessToken: string; formerEmail: string; newEmail: string }> {
  const { api, made, clock } = fixtures;
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const sentAt = readNowInstant();
  await clock.setNow(sentAt);
  const code = await createEmailChangeCode(api, accessToken, newEmail);
  await clock.setNow(buildInstantAfterSeconds(sentAt, afterSeconds));
  const response = await sendEmailChangeConfirmation(api, accessToken, { code });
  return { response, accessToken, formerEmail: user.email, newEmail };
}

test('B-08 AC-2: the right code is answered 200 with the profile holding the new e-mail', async ({
  api,
  made,
}) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const code = await createEmailChangeCode(api, accessToken, newEmail);

  const response = await sendEmailChangeConfirmation(api, accessToken, { code });

  expect(response.status()).toBe(HttpStatus.Ok);
  const profile = (await response.json()) as Profile;
  expect(profile).toMatchObject({ id: user.id, role: AccountRole.Customer, email: newEmail });
});

test('B-08 AC-2: GET /me shows the new e-mail after the change', async ({ api, made }) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  await changeEmail(api, accessToken, newEmail);

  const response = await sendProfileRequest(api, accessToken);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as Profile).email).toBe(newEmail);
});

test('B-08 AC-2: the new e-mail signs in as the same account', async ({ api, made }) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  await changeEmail(api, accessToken, newEmail);

  const response = await sendSignIn(api, newEmail, user.password);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = (await response.json()) as Session;
  expect(session.user).toMatchObject({ id: user.id, email: newEmail });
});

test('B-08 AC-2: the former e-mail is answered 401 at sign-in after the change', async ({
  api,
  made,
}) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  await changeEmail(api, accessToken, generateEmail());

  const response = await sendSignIn(api, user.email, user.password);

  expect(response.status()).toBe(HttpStatus.Unauthorized);
  expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
});

test('B-08 AC-2: a wrong code is answered 422 with the field code and the right one still works', async ({
  api,
  made,
}) => {
  const { accessToken } = await createSignedInCustomer(api, made);
  const code = await createEmailChangeCode(api, accessToken, generateEmail());

  const wrong = await sendEmailChangeConfirmation(api, accessToken, { code: buildOtherCode(code) });
  const right = await sendEmailChangeConfirmation(api, accessToken, { code });

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  expect(right.status()).toBe(HttpStatus.Ok);
});

test('B-08 AC-2: a wrong code does not change the e-mail', async ({ api, made }) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const code = await createEmailChangeCode(api, accessToken, newEmail);

  const wrong = await sendEmailChangeConfirmation(api, accessToken, { code: buildOtherCode(code) });

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  expect((await readProfile(api, accessToken)).email).toBe(user.email);
  expect((await sendSignIn(api, newEmail, user.password)).status()).toBe(HttpStatus.Unauthorized);
});

for (const row of MALFORMED_CHANGE_CODES)
  test(`B-08 AC-2: a code that ${row.name} is answered 422 with the field code`, async ({
    api,
    made,
  }) => {
    const { accessToken } = await createSignedInCustomer(api, made);
    await createEmailChangeCode(api, accessToken, generateEmail());

    const response = await sendEmailChangeConfirmation(api, accessToken, { code: row.build() });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  });

test('B-08 AC-2: a code with no request before it is answered 422 with the field code', async ({
  api,
  made,
}) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);

  const response = await sendEmailChangeConfirmation(api, accessToken, {
    code: buildUnissuedCode(),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  expect((await readProfile(api, accessToken)).email).toBe(user.email);
});

test('B-08 AC-2: a code entered exactly 15 minutes after it was sent is accepted', async ({
  api,
  made,
  clock,
}) => {
  const { response, accessToken, newEmail } = await changeAfterSeconds(
    { api, made, clock },
    CODE_VALIDITY_SECONDS
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readProfile(api, accessToken)).email).toBe(newEmail);
});

test('B-08 AC-2: a code entered 15 minutes and a second after it was sent is answered 422 with the field code', async ({
  api,
  made,
  clock,
}) => {
  const { response, accessToken, formerEmail } = await changeAfterSeconds(
    { api, made, clock },
    CODE_VALIDITY_SECONDS + 1
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  expect((await readProfile(api, accessToken)).email).toBe(formerEmail);
});

test('B-08 AC-2: of concurrent confirmations with the right code exactly one is accepted', async ({
  api,
  made,
}) => {
  test.setTimeout(30_000);
  const { accessToken } = await createSignedInCustomer(api, made);
  const code = await createEmailChangeCode(api, accessToken, generateEmail());

  const responses = await Promise.all(
    Array.from({ length: CONCURRENT_CHANGES }, () =>
      sendEmailChangeConfirmation(api, accessToken, { code })
    )
  );

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    ...Array<number>(CONCURRENT_CHANGES - 1).fill(HttpStatus.Unprocessable),
  ]);
  for (const refused of responses.filter(response => hasStatus(response, HttpStatus.Unprocessable)))
    expect(listProblemFields(await readProblem(refused))).toEqual(['code']);
});

test('B-08 AC-2: the code sent for one account does not change another account @BKG-AUTH-001', async ({
  api,
  made,
}) => {
  const owner = await createSignedInCustomer(api, made);
  const other = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const code = await createEmailChangeCode(api, owner.accessToken, newEmail);

  const response = await sendEmailChangeConfirmation(api, other.accessToken, { code });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
  expect((await readProfile(api, other.accessToken)).email).toBe(other.user.email);
  expect((await readProfile(api, owner.accessToken)).email).toBe(owner.user.email);
  expect((await sendSignIn(api, newEmail, owner.user.password)).status()).toBe(
    HttpStatus.Unauthorized
  );
});

test('B-08 AC-2: a change leaves the other accounts as they were @BKG-AUTH-001', async ({
  api,
  made,
}) => {
  const owner = await createSignedInCustomer(api, made);
  const other = await createSignedInCustomer(api, made);
  await changeEmail(api, owner.accessToken, generateEmail());

  const profile = await readProfile(api, other.accessToken);
  const signedIn = await sendSignIn(api, other.user.email, other.user.password);

  expect(profile.email).toBe(other.user.email);
  expect(signedIn.status()).toBe(HttpStatus.Ok);
});

test('B-08 AC-3: an e-mail that got an account after the request is answered 409 with the field email', async ({
  api,
  made,
}) => {
  const { user, accessToken } = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const code = await createEmailChangeCode(api, accessToken, newEmail);
  const taker = await createTestUser(api, made, { role: AccountRole.Customer, email: newEmail });

  const response = await sendEmailChangeConfirmation(api, accessToken, { code });

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
  expect((await readProfile(api, accessToken)).email).toBe(user.email);
  expect((await sendSignIn(api, newEmail, taker.password)).status()).toBe(HttpStatus.Ok);
});

test('B-08 AC-3: of two accounts confirming the same new e-mail at once exactly one gets it', async ({
  api,
  made,
}) => {
  test.setTimeout(30_000);
  const first = await createSignedInCustomer(api, made);
  const second = await createSignedInCustomer(api, made);
  const newEmail = generateEmail();
  const firstCode = await createEmailChangeCode(api, first.accessToken, newEmail);
  const secondCode = await createEmailChangeCode(api, second.accessToken, newEmail);

  const responses = await Promise.all([
    sendEmailChangeConfirmation(api, first.accessToken, { code: firstCode }),
    sendEmailChangeConfirmation(api, second.accessToken, { code: secondCode }),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    HttpStatus.Conflict,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect(listProblemFields(await readProblem(refused as APIResponse))).toEqual(['email']);
});

for (const row of NO_SESSION_ROWS)
  test(`B-08 AC-4: a confirmation with ${row.name} is answered 401 and changes nothing`, async ({
    api,
    made,
  }) => {
    const { user, accessToken } = await createSignedInCustomer(api, made);
    const code = await createEmailChangeCode(api, accessToken, generateEmail());
    const token = await row.buildToken(api, made);

    const response = await sendEmailChangeConfirmation(api, token, { code });

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    expect((await readProfile(api, accessToken)).email).toBe(user.email);
  });
