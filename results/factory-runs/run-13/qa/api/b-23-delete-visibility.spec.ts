import {
  buildBookingBody,
  buildHotelStay,
  createBooking,
  sendBookingCreate,
} from '../support/bookings.ts';
import { sendHotelDetails } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import {
  createPopularityBookings,
  HOTEL_DELETION,
  HOTEL_LISTINGS,
  ROOM_DELETION,
  ROOM_LISTINGS,
} from '../support/hotel-deletion.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';

const ROOM_BOOKING_FROM_TODAY = 20;
const ROOM_BOOKING_NIGHTS = 2;

test('B-23 AC-2: a deleted hotel is 404 at GET /hotels/{hotelId} @BKG-RES-003', async ({
  admin,
  api,
  frontDesk,
}) => {
  const ids = { hotelId: frontDesk.hotel.id, roomId: frontDesk.room.id };
  expect((await sendHotelDetails(api, ids.hotelId)).status()).toBe(HttpStatus.Ok);

  const deletion = await HOTEL_DELETION.send(admin, ids);
  expect(deletion.status()).toBe(HttpStatus.NoContent);

  const page = await sendHotelDetails(api, ids.hotelId);
  expect(page.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(page)).status).toBe(HttpStatus.NotFound);
});

for (const listing of HOTEL_LISTINGS) {
  test(`B-23 AC-2: a deleted hotel is absent from ${listing.label} @BKG-RES-003`, async ({
    admin,
    api,
    frontDesk,
  }) => {
    const ids = { hotelId: frontDesk.hotel.id, roomId: frontDesk.room.id };
    const context = { api, admin, desk: frontDesk };
    await createPopularityBookings(api, frontDesk);
    expect(await listing.readIds(context)).toContain(ids.hotelId);

    const deletion = await HOTEL_DELETION.send(admin, ids);
    expect(deletion.status()).toBe(HttpStatus.NoContent);

    expect(await listing.readIds(context)).not.toContain(ids.hotelId);
  });
}

for (const listing of ROOM_LISTINGS) {
  test(`B-23 AC-2: a deleted room is absent from ${listing.label} and its sibling stays @BKG-RES-003`, async ({
    admin,
    api,
    frontDesk,
  }) => {
    const sibling = await createRoom(admin, frontDesk.hotel.id);
    const ids = { hotelId: frontDesk.hotel.id, roomId: frontDesk.room.id };
    const context = { api, admin, desk: frontDesk };
    expect(await listing.readIds(context)).toEqual(
      expect.arrayContaining([ids.roomId, sibling.id])
    );

    const deletion = await ROOM_DELETION.send(admin, ids);
    expect(deletion.status()).toBe(HttpStatus.NoContent);

    const after = await listing.readIds(context);
    expect(after).not.toContain(ids.roomId);
    expect(after).toContain(sibling.id);
  });
}

test('B-23 AC-2: booking a deleted room is 404 while its sibling is still bookable @BKG-RES-003', async ({
  admin,
  api,
  customer,
  frontDesk,
}) => {
  const sibling = await createRoom(admin, frontDesk.hotel.id);
  const ids = { hotelId: frontDesk.hotel.id, roomId: frontDesk.room.id };
  const stay = buildHotelStay(frontDesk.hotel, ROOM_BOOKING_FROM_TODAY, ROOM_BOOKING_NIGHTS);
  const deletion = await ROOM_DELETION.send(admin, ids);
  expect(deletion.status()).toBe(HttpStatus.NoContent);

  const refused = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(ids.roomId, stay)
  );

  expect(refused.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(refused)).status).toBe(HttpStatus.NotFound);
  const booked = await createBooking(api, customer.accessToken, buildBookingBody(sibling.id, stay));
  expect(booked.room.id).toBe(sibling.id);
});
