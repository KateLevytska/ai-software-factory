import { AccountRole } from '../support/accounts.ts';
import { test as withRooms } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import { buildRoomSave, createRoom, readRoomsSnapshot, ROOM_REQUESTS } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { NO_SESSION_ROWS, createSignedInUser } from '../support/profile.ts';

const test = withRooms;

const FORBIDDEN_ROLES = [AccountRole.Customer, AccountRole.Receptionist];

for (const request of ROOM_REQUESTS) {
  for (const row of NO_SESSION_ROWS) {
    test(`B-10 AC-4: ${request.label} with ${row.name} is 401 @BKG-AUTH-001`, async ({
      api,
      admin,
      hotel,
      made,
    }) => {
      const room = await createRoom(admin, hotel.id);
      const ids = { hotelId: hotel.id, roomId: room.id };
      const before = await readRoomsSnapshot(admin, ids);

      const response = await request.send(
        { api, token: await row.buildToken(api, made) },
        ids,
        buildRoomSave({ name: 'QA refused' })
      );

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
      expect(await readRoomsSnapshot(admin, ids)).toEqual(before);
    });
  }

  for (const role of FORBIDDEN_ROLES) {
    test(`B-10 AC-4: ${request.label} as a ${role} is 403 @BKG-AUTH-001`, async ({
      api,
      admin,
      hotel,
      made,
    }) => {
      const room = await createRoom(admin, hotel.id);
      const ids = { hotelId: hotel.id, roomId: room.id };
      const before = await readRoomsSnapshot(admin, ids);
      const { token } = await createSignedInUser(api, made, role);

      const response = await request.send(
        { api, token },
        ids,
        buildRoomSave({ name: 'QA refused' })
      );

      expect(response.status()).toBe(HttpStatus.Forbidden);
      expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
      expect(await readRoomsSnapshot(admin, ids)).toEqual(before);
    });
  }
}
