import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AccountRole, generateUnknownId } from '../support/accounts.ts';
import { buildStayQuery } from '../support/booking-change.ts';
import { buildHotelStay } from '../support/bookings.ts';
import { createStayInState } from '../support/desk-answers.ts';
import {
  buildDeskChange,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  expectDeskUntouched,
  sendDeskCancel,
  sendDeskChange,
  sendDeskRooms,
} from '../support/desk-change.ts';
import { expectDeskBooking, type FrontDesk } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

test.describe.configure({ timeout: 30_000 });

const ROOMS_FROM_TODAY = 50;
const ROOMS_NIGHTS = 2;

/** Who sends a desk operation, about which booking, and the desk whose hotel the change is written for. */
interface DeskCall {
  api: APIRequestContext;
  token: string | undefined;
  bookingId: string;
  desk: FrontDesk;
}

/** The three operations of B-20, each as a caller sends it. */
const DESK_OPERATIONS = [
  {
    name: 'PUT /desk/bookings/{bookingId}',
    send: async (call: DeskCall): Promise<APIResponse> =>
      sendDeskChange(
        call.api,
        call,
        buildDeskChange(call.desk, {
          fromToday: DESK_MOVED_FROM_TODAY,
          nights: DESK_MOVED_NIGHTS,
        })
      ),
  },
  {
    name: 'POST /desk/bookings/{bookingId}/cancel',
    send: async (call: DeskCall): Promise<APIResponse> => sendDeskCancel(call.api, call),
  },
  {
    name: 'GET /desk/bookings/{bookingId}/available-rooms',
    send: async (call: DeskCall): Promise<APIResponse> =>
      sendDeskRooms(
        call.api,
        call,
        buildStayQuery(buildHotelStay(call.desk.hotel, ROOMS_FROM_TODAY, ROOMS_NIGHTS), 1)
      ),
  },
];

/** The roles that are not the front desk: a customer (here the booking's own owner) and an admin. */
const NON_DESK_ROLES = [AccountRole.Customer, AccountRole.Admin];

for (const operation of DESK_OPERATIONS) {
  for (const row of NO_SESSION_ROWS)
    test(`B-20 AC-6: ${operation.name} with ${row.name} is 401 and the booking stays @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const bookingId = await createStayInState(api, frontDesk, {
        customerId: customer.user.id,
        status: StoredStatus.Confirmed,
      });
      const before = await expectDeskBooking(api, frontDesk.token, bookingId);
      const token = await row.buildToken(api, made);

      const response = await operation.send({ api, token, bookingId, desk: frontDesk });

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      await expectDeskUntouched(api, frontDesk.token, before);
    });

  for (const role of NON_DESK_ROLES)
    test(`B-20 AC-6: ${operation.name} as a ${role} is 403 and the booking stays @BKG-AUTH-001`, async ({
      api,
      made,
      customer,
      frontDesk,
    }) => {
      const bookingId = await createStayInState(api, frontDesk, {
        customerId: customer.user.id,
        status: StoredStatus.Confirmed,
      });
      const before = await expectDeskBooking(api, frontDesk.token, bookingId);
      const token =
        role === AccountRole.Customer
          ? customer.accessToken
          : (await createSignedInUser(api, made, role)).token;

      const response = await operation.send({
        api,
        token,
        bookingId,
        desk: frontDesk,
      });

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
      await expectDeskUntouched(api, frontDesk.token, before);
    });

  test(`B-20 AC-6: ${operation.name} of a booking of another hotel is 404 and the booking stays @BKG-AUTH-001 @BKG-DESK-001`, async ({
    api,
    customer,
    frontDesk,
    otherDesk,
  }) => {
    const foreignId = await createStayInState(api, otherDesk, {
      customerId: customer.user.id,
      status: StoredStatus.Confirmed,
    });
    const foreign = await expectDeskBooking(api, otherDesk.token, foreignId);

    const response = await operation.send({
      api,
      token: frontDesk.token,
      bookingId: foreignId,
      desk: frontDesk,
    });

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
    await expectDeskUntouched(api, otherDesk.token, foreign);
  });

  test(`B-20 AC-6: ${operation.name} of a booking nobody has is 404 @BKG-AUTH-001`, async ({
    api,
    frontDesk,
  }) => {
    const response = await operation.send({
      api,
      token: frontDesk.token,
      bookingId: generateUnknownId(),
      desk: frontDesk,
    });

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
  });
}

test('B-20 AC-1: the web client may send PUT /desk/bookings/{bookingId}', async ({ api }) => {
  const response = await sendPreflight(api, 'desk/bookings/any-id', 'PUT');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'PUT');
});

test('B-20 AC-4: the web client may send POST /desk/bookings/{bookingId}/cancel', async ({
  api,
}) => {
  const response = await sendPreflight(api, 'desk/bookings/any-id/cancel', 'POST');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'POST');
});
