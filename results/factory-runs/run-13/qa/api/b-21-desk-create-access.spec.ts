import { AccountRole } from '../support/accounts.ts';
import {
  buildDeskCreateBody,
  buildDeskStay,
  buildVisitor,
  expectStayStillFree,
  sendDeskCreate,
} from '../support/desk-create.ts';
import { fetchDeskList } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { createSignedInUser, NO_SESSION_ROWS } from '../support/profile.ts';

const DESK_CREATE_FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Admin];

for (const row of NO_SESSION_ROWS)
  test(`B-21 AC-5: a booking with ${row.name} is 401 and the room stays free @BKG-AUTH-001`, async ({
    api,
    made,
    frontDesk,
  }) => {
    const stay = buildDeskStay(frontDesk);
    const token = await row.buildToken(api, made);

    const response = await sendDeskCreate(
      api,
      token,
      buildDeskCreateBody(frontDesk.room.id, stay, { visitor: buildVisitor() })
    );

    expect(response.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    expect((await fetchDeskList(api, frontDesk.token)).page.total).toBe(0);
  });

for (const role of DESK_CREATE_FORBIDDEN_ROLES)
  test(`B-21 AC-5: a booking by a ${role} is 403 and the room stays free @BKG-AUTH-001`, async ({
    api,
    made,
    frontDesk,
  }) => {
    const stay = buildDeskStay(frontDesk);
    const caller = await createSignedInUser(api, made, role);

    const response = await sendDeskCreate(
      api,
      caller.token,
      buildDeskCreateBody(frontDesk.room.id, stay, { visitor: buildVisitor() })
    );

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
    expect((await fetchDeskList(api, frontDesk.token)).page.total).toBe(0);
  });

test('B-21 AC-5: a room of another hotel is 403 and nothing is stored there @BKG-AUTH-001 @BKG-DESK-001', async ({
  api,
  frontDesk,
  otherDesk,
}) => {
  const stay = buildDeskStay(otherDesk);

  const response = await sendDeskCreate(
    api,
    frontDesk.token,
    buildDeskCreateBody(otherDesk.room.id, stay, { visitor: buildVisitor() })
  );

  expect(response.status()).toBe(HttpStatus.Forbidden);
  expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
  expect((await fetchDeskList(api, otherDesk.token)).page.total).toBe(0);
  expect((await fetchDeskList(api, frontDesk.token)).page.total).toBe(0);
  await expectStayStillFree(api, otherDesk, stay);
});

test('B-21 AC-5: the web client may send POST /desk/bookings', async ({ api }) => {
  const response = await sendPreflight(api, 'desk/bookings', 'POST');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'POST');
});
