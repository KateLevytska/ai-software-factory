import { AccountRole } from '../support/accounts.ts';
import { BookingTab, sendBookingList } from '../support/booking-list.ts';
import { expect, test } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

const NON_CUSTOMER_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

for (const row of NO_SESSION_ROWS) {
  test(`B-15 AC-5: with ${row.name} the list is 401`, async ({ api, made }) => {
    const token = await row.buildToken(api, made);

    const response = await sendBookingList(api, token, { tab: BookingTab.Upcoming });

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });
}

for (const role of NON_CUSTOMER_ROLES) {
  test(`B-15 AC-5: a ${role} gets 403 from the list @BKG-AUTH-001`, async ({ api, made }) => {
    const staff = await createSignedInUser(api, made, role);

    const response = await sendBookingList(api, staff.token, { tab: BookingTab.Upcoming });

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
  });
}

test('B-15 AC-1: the web client may send GET /bookings', async ({ api }) => {
  const response = await sendPreflight(api, 'bookings', 'GET');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'GET');
});
