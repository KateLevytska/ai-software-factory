import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/bookings.ts';
import {
  ALL_EXIST,
  COMPLETED_STATE,
  CONFIRMED_STATE,
  createStateBooking,
  DELETION_ROWS,
  HOTEL_DELETION,
  HOLDING_STATES,
  OVER_STATES,
  readExistence,
  ROOM_DELETION,
} from '../support/hotel-deletion.ts';
import { createRoom, sendRoomRead } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

for (const row of DELETION_ROWS) {
  for (const state of HOLDING_STATES) {
    test(`B-23 AC-1: deleting a ${row.target} with a ${state.label} booking is 409 and deletes nothing @BKG-RES-003 @BKG-LC-001`, async ({
      api,
      admin,
      stayRoom,
    }) => {
      const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };
      await createStateBooking(api, stayRoom, state);

      const response = await row.send(admin, ids);

      expect(response.status()).toBe(HttpStatus.Conflict);
      expect((await readProblem(response)).rule).toBe(RuleId.BkgRes003);
      expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
    });
  }

  for (const state of OVER_STATES) {
    test(`B-23 AC-1: a ${row.target} with only a ${state.label} booking is deleted @BKG-RES-003 @BKG-LC-001`, async ({
      api,
      admin,
      stayRoom,
    }) => {
      const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };
      await createStateBooking(api, stayRoom, state);

      const response = await row.send(admin, ids);

      expect(response.status()).toBe(HttpStatus.NoContent);
      expect(await readExistence(admin, ids)).toEqual(row.afterDeletion);
    });
  }

  test(`B-23 AC-1: a ${row.target} with no booking at all is deleted @BKG-RES-003`, async ({
    admin,
    stayRoom,
  }) => {
    const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };

    const response = await row.send(admin, ids);

    expect(response.status()).toBe(HttpStatus.NoContent);
    expect(await readExistence(admin, ids)).toEqual(row.afterDeletion);
  });
}

test('B-23 AC-1: a hotel is refused when only another of its rooms has an open booking @BKG-RES-003', async ({
  api,
  admin,
  stayRoom,
}) => {
  const otherRoom = await createRoom(admin, stayRoom.hotel.id);
  await createStateBooking(api, stayRoom, COMPLETED_STATE);
  await createStateBooking(api, { hotel: stayRoom.hotel, room: otherRoom }, CONFIRMED_STATE);
  const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };

  const response = await HOTEL_DELETION.send(admin, ids);

  expect(response.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgRes003);
  expect(await readExistence(admin, ids)).toEqual(ALL_EXIST);
  expect((await sendRoomRead(admin, otherRoom.id)).status()).toBe(HttpStatus.Ok);
});

test('B-23 AC-1: a room is deleted although another room of its hotel has an open booking @BKG-RES-003', async ({
  api,
  admin,
  stayRoom,
}) => {
  const otherRoom = await createRoom(admin, stayRoom.hotel.id);
  await createStateBooking(api, { hotel: stayRoom.hotel, room: otherRoom }, CONFIRMED_STATE);
  const ids = { hotelId: stayRoom.hotel.id, roomId: stayRoom.room.id };

  const response = await ROOM_DELETION.send(admin, ids);

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await readExistence(admin, ids)).toEqual(ROOM_DELETION.afterDeletion);
  expect((await sendRoomRead(admin, otherRoom.id)).status()).toBe(HttpStatus.Ok);
});
