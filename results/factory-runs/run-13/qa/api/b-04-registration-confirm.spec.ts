import { mergeTests } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AccountRole, endSession, generateEmail } from '../support/accounts.ts';
import type { Session } from '../support/accounts.ts';
import { readNowInstant, readSecondsUntil, buildInstantAfterSeconds } from '../support/dates.ts';
import { expect, test as base } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import type { TestClockControl } from '../support/fixtures/clock.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildOtherCode,
  CODE_VALIDITY_SECONDS,
  failConfirmations,
  readConfirmedSession,
  readRegistrationCode,
  registerCustomer,
  sendCodeRequest,
  sendConfirmation,
} from '../support/registration.ts';

const test = mergeTests(base, clockFixture);

const TRIES = PRODUCT_CONFIG.security.lockout.failedSignIns;
const CONCURRENT_CONFIRMATIONS = 3;
const NO_SUCH_CODE = '0'.repeat(PRODUCT_CONFIG.accounts.confirmationCodeDigits);

test('B-04 AC-4: the right code confirms the e-mail and returns a session of the new customer', async ({
  api,
  made,
}) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);

  const response = await sendConfirmation(api, registration.email, code);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = await readConfirmedSession(response, made);
  expect(session.user).toMatchObject({
    role: AccountRole.Customer,
    email: registration.email,
    firstName: registration.firstName,
    lastName: registration.lastName,
  });
  expect(session.refreshToken.length).toBeGreaterThan(0);
  expect(readSecondsUntil(session.expiresAt)).toBeGreaterThan(0);
  await endSession(api, session.accessToken);
});

test('B-04 AC-4: a wrong code is answered 422 with the field code and the right one still works', async ({
  api,
  made,
}) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);

  const wrong = await sendConfirmation(api, registration.email, buildOtherCode(code));
  const right = await sendConfirmation(api, registration.email, code);

  expect(wrong.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(wrong))).toEqual(['code']);
  await readConfirmedSession(right, made);
});

test('B-04 AC-4: a used code is answered 422 with the field code', async ({ api, made }) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await readConfirmedSession(await sendConfirmation(api, registration.email, code), made);

  const second = await sendConfirmation(api, registration.email, code);

  expect(second.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(second))).toEqual(['code']);
});

test('B-04 AC-4: of concurrent confirmations with the right code exactly one is accepted', async ({
  api,
  made,
}) => {
  test.setTimeout(30_000);
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);

  const responses = await Promise.all(
    Array.from({ length: CONCURRENT_CONFIRMATIONS }, () =>
      sendConfirmation(api, registration.email, code)
    )
  );

  const statuses = responses.map(response => response.status()).sort();
  expect(statuses).toEqual([
    HttpStatus.Ok,
    ...Array<number>(CONCURRENT_CONFIRMATIONS - 1).fill(HttpStatus.Unprocessable),
  ]);
  const accepted = responses.find(response => hasStatus(response, HttpStatus.Ok));
  await readConfirmedSession(accepted!, made);
  for (const response of responses.filter(item => hasStatus(item, HttpStatus.Unprocessable)))
    expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-04 AC-4: the code of another registration is answered 422 with the field code', async ({
  api,
}) => {
  const registration = await registerCustomer(api);
  const other = await registerCustomer(api);
  const otherCode = await readRegistrationCode(api, other.email);
  const ownCode = await readRegistrationCode(api, registration.email);
  const code = otherCode === ownCode ? buildOtherCode(otherCode) : otherCode;

  const response = await sendConfirmation(api, registration.email, code);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-04 AC-4: a code for an e-mail nobody registered is answered 422 with the field code', async ({
  api,
}) => {
  const response = await sendConfirmation(api, generateEmail(), NO_SUCH_CODE);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

/**
 * Fixes the product's clock at one instant, registers (the code is sent at that instant), moves the
 * clock `afterSeconds` later and sends the right code: the answer, and the e-mail it was for.
 */
async function confirmAfterSeconds(
  api: APIRequestContext,
  clock: TestClockControl,
  afterSeconds: number
): Promise<{ response: APIResponse; email: string }> {
  const sentAt = readNowInstant();
  await clock.setNow(sentAt);
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await clock.setNow(buildInstantAfterSeconds(sentAt, afterSeconds));
  return {
    response: await sendConfirmation(api, registration.email, code),
    email: registration.email,
  };
}

test('B-04 AC-4: a code entered exactly 15 minutes after it was sent is accepted', async ({
  api,
  made,
  clock,
}) => {
  const { response, email } = await confirmAfterSeconds(api, clock, CODE_VALIDITY_SECONDS);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = await readConfirmedSession(response, made);
  expect(session.user.email).toBe(email);
});

test('B-04 AC-4: a code entered 15 minutes and a second after it was sent is answered 422 with the field code', async ({
  api,
  clock,
}) => {
  const { response } = await confirmAfterSeconds(api, clock, CODE_VALIDITY_SECONDS + 1);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-04 AC-4: a malformed e-mail on the confirmation is answered 422 with the field email @BKG-AUTH-002', async ({
  api,
}) => {
  const response = await sendConfirmation(api, 'guest@hotel', NO_SUCH_CODE);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('email');
});

test(`B-04 AC-5: after ${TRIES - 1} wrong tries the right code is still accepted`, async ({
  api,
  made,
}) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await failConfirmations(api, { email: registration.email, rightCode: code }, TRIES - 1);

  const response = await sendConfirmation(api, registration.email, code);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = await readConfirmedSession(response, made);
  expect(session.user.email).toBe(registration.email);
});

test(`B-04 AC-5: after ${TRIES} wrong tries the right code is answered 422 with the field code`, async ({
  api,
}) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await failConfirmations(api, { email: registration.email, rightCode: code }, TRIES);

  const response = await sendConfirmation(api, registration.email, code);

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['code']);
});

test('B-04 AC-5: a new code lifts the block after the wrong tries', async ({ api, made }) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await failConfirmations(api, { email: registration.email, rightCode: code }, TRIES);
  const resend = await sendCodeRequest(api, registration.email);
  expect(resend.status()).toBe(HttpStatus.NoContent);
  const newCode = await readRegistrationCode(api, registration.email);

  const response = await sendConfirmation(api, registration.email, newCode);

  expect(response.status()).toBe(HttpStatus.Ok);
  const session = await readConfirmedSession(response, made);
  expect(session.user.email).toBe(registration.email);
});

test('B-04 AC-7: the right password before the confirmation is answered 403', async ({ api }) => {
  const registration = await registerCustomer(api);

  const response = await api.post('auth/sign-in', {
    data: { email: registration.email, password: registration.password },
  });

  expect(response.status()).toBe(HttpStatus.Forbidden);
  expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
});

test('B-04 AC-7: the right password after the confirmation is answered 200 with the customer', async ({
  api,
  made,
}) => {
  const registration = await registerCustomer(api);
  const code = await readRegistrationCode(api, registration.email);
  await readConfirmedSession(await sendConfirmation(api, registration.email, code), made);

  const response = await api.post('auth/sign-in', {
    data: { email: registration.email, password: registration.password },
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as Session).user).toMatchObject({
    role: AccountRole.Customer,
    email: registration.email,
  });
});
