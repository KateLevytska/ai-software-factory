import { AccountRole } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import { createHotel, readServedHotelIds, sendReceptionistList } from '../support/hotels.ts';
import type { ReceptionistView } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';
import {
  createActiveStaff,
  buildStaffInvite,
  createInvitedStaff,
  expectStaffPage,
  sendStaffInvite,
  sendStaffList,
} from '../support/staff.ts';

const STAFF_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Receptionist];

for (const row of NO_SESSION_ROWS) {
  test(`B-24 AC-6: GET /admin/staff with ${row.name} is answered 401 @BKG-AUTH-001`, async ({
    api,
    made,
  }) => {
    const response = await sendStaffList(api, await row.buildToken(api, made));

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
  });

  test(`B-24 AC-6: POST /admin/staff with ${row.name} is answered 401 and nothing is created @BKG-AUTH-001`, async ({
    api,
    made,
    desk,
  }) => {
    const data = buildStaffInvite();

    const response = await sendStaffInvite(api, await row.buildToken(api, made), data);

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    expect((await expectStaffPage(api, desk.token, { query: data.email })).total).toBe(0);
  });
}

for (const role of STAFF_FORBIDDEN_ROLES) {
  test(`B-24 AC-6: GET /admin/staff as a ${role} is answered 403 @BKG-AUTH-001`, async ({
    api,
    made,
  }) => {
    const caller = await createSignedInUser(api, made, role);

    const response = await sendStaffList(api, caller.token);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
  });

  test(`B-24 AC-6: POST /admin/staff as a ${role} is answered 403 and nothing is created @BKG-AUTH-001`, async ({
    api,
    made,
    desk,
  }) => {
    const caller = await createSignedInUser(api, made, role);
    const data = buildStaffInvite();

    const response = await sendStaffInvite(api, caller.token, data);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
    expect((await expectStaffPage(api, desk.token, { query: data.email })).total).toBe(0);
  });
}

test('B-24 AC-6: an invited receptionist is in GET /admin/receptionists with the hotel once ACTIVE, not before @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });
  const before = await readServedHotelIds(api, desk, member.email);

  await createActiveStaff(api, member.email);

  const response = await sendReceptionistList(api, desk.token, { query: member.email });
  expect(response.status()).toBe(HttpStatus.Ok);
  const listed = ((await response.json()) as { items: ReceptionistView[] }).items;
  expect(before).toEqual([]);
  expect(listed.map(item => item.email)).toEqual([member.email]);
  expect(listed[0]?.hotelIds).toEqual([hotel.id]);
});

test('B-24 AC-6: the session of an accepted receptionist is answered 403 at GET /admin/staff @BKG-AUTH-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const member = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });
  const session = await createActiveStaff(api, member.email);

  const response = await sendStaffList(api, session.accessToken);

  expect(response.status()).toBe(HttpStatus.Forbidden);
});
