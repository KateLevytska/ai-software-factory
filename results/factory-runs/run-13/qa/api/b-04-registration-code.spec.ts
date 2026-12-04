import { AccountRole, createTestUser, generateEmail } from '../support/accounts.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  buildOtherCode,
  listCodeEmails,
  readConfirmedSession,
  readRegistrationCode,
  registerCustomer,
  sendCodeRequest,
  sendConfirmation,
} from '../support/registration.ts';

test('B-04 AC-6: a new code is sent to the e-mail and the answer is 204', async ({ api }) => {
  const registration = await registerCustomer(api);

  const response = await sendCodeRequest(api, registration.email);

  expect(response.status()).toBe(HttpStatus.NoContent);
  const emails = await listCodeEmails(api, registration.email);
  expect(emails).toHaveLength(2);
  expect(emails[0]?.to).toBe(registration.email);
});

test('B-04 AC-6: the earlier code is answered 422 with the field code and the new one confirms', async ({
  api,
  made,
}) => {
  const registration = await registerCustomer(api);
  const earlier = await readRegistrationCode(api, registration.email);
  const resend = await sendCodeRequest(api, registration.email);
  expect(resend.status()).toBe(HttpStatus.NoContent);
  const fresh = await readRegistrationCode(api, registration.email);
  const staleCode = earlier === fresh ? buildOtherCode(fresh) : earlier;

  const stale = await sendConfirmation(api, registration.email, staleCode);
  const accepted = await sendConfirmation(api, registration.email, fresh);

  expect(stale.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(stale))).toEqual(['code']);
  const session = await readConfirmedSession(accepted, made);
  expect(session.user.email).toBe(registration.email);
});

test('B-04 AC-6: an unknown e-mail gets the same 204 answer and no e-mail is sent', async ({
  api,
}) => {
  const registration = await registerCustomer(api);
  const known = await sendCodeRequest(api, registration.email);
  const unknownEmail = generateEmail();

  const unknown = await sendCodeRequest(api, unknownEmail);

  expect(unknown.status()).toBe(known.status());
  expect(unknown.status()).toBe(HttpStatus.NoContent);
  expect(await unknown.text()).toBe(await known.text());
  expect(await listCodeEmails(api, unknownEmail)).toHaveLength(0);
});

test('B-04 AC-6: the e-mail of an account that has no unconfirmed registration gets the same 204 and no e-mail', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, { role: AccountRole.Customer });

  const response = await sendCodeRequest(api, user.email);

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listCodeEmails(api, user.email)).toHaveLength(0);
});

test('B-04 AC-6: a malformed e-mail is answered 422 with the field email @BKG-AUTH-002', async ({
  api,
}) => {
  const response = await sendCodeRequest(api, 'guest@hotel');

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});
