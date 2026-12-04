import { AccountRole, generateEmail } from '../support/accounts.ts';
import {
  buildDeskStay,
  buildVisitor,
  expectStayStillFree,
  sendGuestBooking,
} from '../support/desk-create.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { createSignedInUser } from '../support/profile.ts';
import { buildEmailAtLength, LONGEST_EMAIL, MALFORMED_EMAILS } from '../support/registration.ts';

const EMPTY_EMAIL = { name: 'is empty', email: '' };

test('B-21 AC-3: a booking for both a customer and a visitor is 422 and stores nothing @BKG-DESK-001', async ({
  api,
  made,
  frontDesk,
}) => {
  const customer = await createSignedInUser(api, made, AccountRole.Customer);
  const stay = buildDeskStay(frontDesk);

  const refused = await sendGuestBooking(api, frontDesk, {
    stay,
    email: customer.user.email,
    visitor: buildVisitor(),
  });

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).not.toEqual([]);
  await expectStayStillFree(api, frontDesk, stay);
});

test('B-21 AC-3: a booking for neither a customer nor a visitor is 422 and stores nothing @BKG-DESK-001', async ({
  api,
  frontDesk,
}) => {
  const stay = buildDeskStay(frontDesk);
  const neither = { email: undefined, visitor: undefined };

  const refused = await sendGuestBooking(api, frontDesk, { stay, ...neither });

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).not.toEqual([]);
  await expectStayStillFree(api, frontDesk, stay);
});

for (const row of [...MALFORMED_EMAILS, EMPTY_EMAIL])
  test(`B-21 AC-3: an e-mail that ${row.name} is 422 with the field email @BKG-AUTH-002`, async ({
    api,
    frontDesk,
  }) => {
    const stay = buildDeskStay(frontDesk);

    const refused = await sendGuestBooking(api, frontDesk, { stay, email: row.email });

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toEqual(['email']);
    await expectStayStillFree(api, frontDesk, stay);
  });

test('B-21 AC-3: an e-mail of exactly the longest length with an account is accepted @BKG-AUTH-002', async ({
  api,
  made,
  frontDesk,
}) => {
  const email = buildEmailAtLength(LONGEST_EMAIL);
  expect(email).toHaveLength(LONGEST_EMAIL);
  await createSignedInUser(api, made, { role: AccountRole.Customer, email });

  const response = await sendGuestBooking(api, frontDesk, {
    stay: buildDeskStay(frontDesk),
    email,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { guest: { kind: string } }).guest.kind).toBe('CUSTOMER');
});

test('B-21 AC-3: a well-formed e-mail with no customer account is 422 with the field email and stores nothing', async ({
  api,
  frontDesk,
}) => {
  const stay = buildDeskStay(frontDesk);

  const refused = await sendGuestBooking(api, frontDesk, { stay, email: generateEmail() });

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toEqual(['email']);
  await expectStayStillFree(api, frontDesk, stay);
});
