import { generateUnknownId } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { ALL_EXIST, DELETION_ROWS, readExistence } from '../support/hotel-deletion.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { NO_SESSION_ROWS } from '../support/profile.ts';

const DELETE_PREFLIGHT_ROWS = [
  { route: '/admin/hotels/{hotelId}', path: 'admin/hotels/any' },
  { route: '/admin/rooms/{roomId}', path: 'admin/rooms/any' },
];

for (const row of DELETE_PREFLIGHT_ROWS) {
  test(`B-23 AC-1: the web client may send DELETE ${row.route}`, async ({ api }) => {
    const response = await sendPreflight(api, row.path, 'DELETE');

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, 'DELETE');
  });
}

for (const row of DELETION_ROWS) {
  test(`B-23 AC-5: deleting an unknown ${row.target} is 404 @BKG-RES-003`, async ({ admin }) => {
    const response = await row.send(admin, {
      hotelId: generateUnknownId(),
      roomId: generateUnknownId(),
    });

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
  });

  test(`B-23 AC-5: deleting a ${row.target} twice is 404 the second time @BKG-RES-003`, async ({
    admin,
    stayRoom,
  }) => {
    const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };
    const first = await row.send(admin, ids);
    expect(first.status()).toBe(HttpStatus.NoContent);

    const second = await row.send(admin, ids);

    expect(second.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(second)).status).toBe(HttpStatus.NotFound);
  });

  for (const session of NO_SESSION_ROWS) {
    test(`B-23 AC-5: deleting a ${row.target} with ${session.name} is 401 and deletes nothing @BKG-AUTH-001`, async ({
      admin,
      api,
      made,
      stayRoom,
    }) => {
      const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };

      const response = await row.send({ api, token: await session.buildToken(api, made) }, ids);

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
    });
  }

  test(`B-23 AC-5: a customer deleting a ${row.target} is 403 and deletes nothing @BKG-AUTH-001`, async ({
    admin,
    api,
    customer,
    stayRoom,
  }) => {
    const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };

    const response = await row.send({ api, token: customer.accessToken }, ids);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
    expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
  });

  test(`B-23 AC-5: the receptionist of a hotel deleting a ${row.target} is 403 and deletes nothing @BKG-AUTH-001`, async ({
    admin,
    api,
    frontDesk,
  }) => {
    const ids = { hotelId: frontDesk.hotel.id, roomId: frontDesk.room.id };

    const response = await row.send({ api, token: frontDesk.token }, ids);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
    expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
  });
}
