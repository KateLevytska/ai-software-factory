import { AccountRole } from '../support/accounts.ts';
import { generateUnknownId } from '../support/accounts.ts';
import {
  createStaysOnDays,
  DESK_READS,
  expectDeskBooking,
  sendDeskBooking,
} from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

const DESK_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Admin];

for (const read of DESK_READS) {
  for (const row of NO_SESSION_ROWS)
    test(`B-18 AC-6: ${read.name} with ${row.name} is answered 401 @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const [bookingId] = await createStaysOnDays(api, frontDesk, {
        customerId: customer.user.id,
        days: [10],
      });

      const token = await row.buildToken(api, made);

      const response = await read.send({ api, token, bookingId: bookingId! });

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      const problem = await readProblem(response);
      expect(problem.status).toBe(HttpStatus.Unauthorized);
      expect(problem).not.toHaveProperty('items');
    });

  for (const role of DESK_FORBIDDEN_ROLES)
    test(`B-18 AC-6: ${read.name} as a ${role} is answered 403 @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const [bookingId] = await createStaysOnDays(api, frontDesk, {
        customerId: customer.user.id,
        days: [10],
      });
      const caller = await createSignedInUser(api, made, role);

      const response = await read.send({ api, token: caller.token, bookingId: bookingId! });

      expect(response.status()).toBe(HttpStatus.Forbidden);
      const problem = await readProblem(response);
      expect(problem.status).toBe(HttpStatus.Forbidden);
      expect(problem).not.toHaveProperty('items');
    });
}

test('B-18 AC-6: a booking of another hotel is answered 404 and its own receptionist still reads it @BKG-AUTH-001 @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
  otherDesk,
}) => {
  const [foreignId] = await createStaysOnDays(api, otherDesk, {
    customerId: customer.user.id,
    days: [10],
  });

  const response = await sendDeskBooking(api, frontDesk.token, foreignId!);

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
  expect((await expectDeskBooking(api, otherDesk.token, foreignId!)).id).toBe(foreignId);
});

test('B-18 AC-6: a booking nobody has is answered 404 @BKG-AUTH-001', async ({
  api,
  frontDesk,
}) => {
  const response = await sendDeskBooking(api, frontDesk.token, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});
