import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateEmail,
  joinEmail,
} from '../support/accounts.ts';
import { test as base, expect } from '../support/fixtures.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  buildInvitationAcceptance,
  createInvitedStaff,
  listInvitationEmails,
  readInvitationCode,
  createInvitationCode,
  sendInvitationAcceptance,
  sendInvitationCodeRequest,
} from '../support/staff.ts';
import { mergeTests } from '@playwright/test';

const test = mergeTests(base, hotels);

test('B-24 AC-4: a new code is answered 204 with no body and mailed to the invited e-mail', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);

  const response = await sendInvitationCodeRequest(api, { email: member.email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await response.text()).toBe('');
  expect(await listInvitationEmails(api, member.email)).toHaveLength(2);
});

test('B-24 AC-4: the old code is answered 422 at code and the new one accepts the invitation', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const first = await readInvitationCode(api, member.email);
  const second = await createInvitationCode(api, member.email);

  const replaced = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, { code: first })
  );
  const current = await sendInvitationAcceptance(
    api,
    await buildInvitationAcceptance(api, member.email, { code: second })
  );

  expect(second).not.toBe(first);
  expect(replaced.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(replaced))).toEqual(['code']);
  expect(current.status()).toBe(HttpStatus.Ok);
});

test('B-24 AC-4: an e-mail nobody invited is answered 204 with no body like an invited one and nothing is mailed', async ({
  api,
  desk,
}) => {
  const member = await createInvitedStaff(api, desk);
  const unknown = generateEmail();

  const known = await sendInvitationCodeRequest(api, { email: member.email });
  const other = await sendInvitationCodeRequest(api, { email: unknown });

  expect(other.status()).toBe(known.status());
  expect(other.status()).toBe(HttpStatus.NoContent);
  expect(await other.text()).toBe(await known.text());
  expect(await listInvitationEmails(api, unknown)).toEqual([]);
});

test('B-24 AC-4: an account that is not invited is answered 204 and nothing is mailed', async ({
  api,
  made,
}) => {
  const user = await createTestUser(api, made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
  });

  const response = await sendInvitationCodeRequest(api, { email: user.email });

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await listInvitationEmails(api, user.email)).toEqual([]);
});

test('B-24 AC-4: a malformed e-mail is answered 422 at email @BKG-AUTH-002', async ({ api }) => {
  const response = await sendInvitationCodeRequest(api, { email: joinEmail('guest', 'hotel') });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['email']);
});
