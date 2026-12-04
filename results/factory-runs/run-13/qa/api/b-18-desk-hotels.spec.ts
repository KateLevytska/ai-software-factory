import { mergeTests } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { sendDeskHotels, type DeskHotelList } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test as deskFixture } from '../support/fixtures/desk.ts';
import { test as hotelsFixture } from '../support/fixtures/hotels.ts';
import { createHotel, createRoom, readServedHotelIds } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { createActiveStaff, createInvitedStaff } from '../support/staff.ts';

const test = mergeTests(deskFixture, hotelsFixture);

test('B-18 AC-6: GET /desk/hotels lists the hotel the receptionist serves with its rooms and no other hotel @BKG-AUTH-001 @BKG-DESK-001', async ({
  api,
  admin,
  frontDesk,
  otherDesk,
}) => {
  const secondRoom = await createRoom(admin, frontDesk.hotel.id);

  const response = await sendDeskHotels(api, frontDesk.token);

  expect(response.status()).toBe(HttpStatus.Ok);
  const body = (await response.json()) as DeskHotelList;
  expect(body.items.map(item => item.id)).toEqual([frontDesk.hotel.id]);
  expect(body.items[0]).toMatchObject({
    name: frontDesk.hotel.name,
    timeZone: frontDesk.hotel.timeZone,
  });
  const listedRooms = body.items[0]!.rooms;
  expect(listedRooms).toHaveLength(2);
  expect(listedRooms).toEqual(
    expect.arrayContaining(
      [frontDesk.room, secondRoom].map(room => ({
        id: room.id,
        name: room.name,
        category: room.category,
        capacity: room.capacity,
      }))
    )
  );
  expect(JSON.stringify(body)).not.toContain(otherDesk.hotel.id);
});

test('B-24 AC-6: a receptionist invited to a hotel reads that hotel at GET /desk/hotels and is listed with it once ACTIVE @BKG-STAFF-001', async ({
  api,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const room = await createRoom({ api, token: desk.token }, hotel.id);
  const member = await createInvitedStaff(api, desk, {
    role: AccountRole.Receptionist,
    hotelIds: [hotel.id],
  });
  const session = await createActiveStaff(api, member.email);

  const response = await sendDeskHotels(api, session.accessToken);

  expect(response.status()).toBe(HttpStatus.Ok);
  const body = (await response.json()) as DeskHotelList;
  expect(body.items.map(item => item.id)).toEqual([hotel.id]);
  expect(body.items[0]!.rooms.map(item => item.id)).toEqual([room.id]);
  expect(await readServedHotelIds(api, desk, member.email)).toEqual([hotel.id]);
});
