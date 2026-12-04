import { addDays } from '../support/dates.ts';
import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildOfferStay,
  createTestBooking,
  listOfferIds,
  fetchFreeRooms,
  StoredStatus,
} from '../support/free-rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';

const OVERLAPPING = [StoredStatus.Requested, StoredStatus.NeedsCall, StoredStatus.Confirmed];
const NOT_BLOCKING = [StoredStatus.Cancelled, StoredStatus.Rejected];

test('B-11 AC-2: a room too small for the guests is not offered @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { capacity: 2 });
  const large = await createRoom(admin, hotel.id, { capacity: 4 });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...buildOfferStay(hotel.timeZone),
    guests: 3,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(offers)).toEqual([large.id]);
  expect(offers.total).toBe(1);
});

test('B-11 AC-2: every room that holds the guests is offered @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  const small = await createRoom(admin, hotel.id, { capacity: 2 });
  const large = await createRoom(admin, hotel.id, { capacity: 4 });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...buildOfferStay(hotel.timeZone),
    guests: 2,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(offers).sort()).toEqual([small.id, large.id].sort());
  expect(offers.total).toBe(2);
});

test('B-11 AC-2: a room that holds exactly the guests is offered @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id, { capacity: 3 });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...buildOfferStay(hotel.timeZone),
    guests: 3,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(offers)).toEqual([room.id]);
});

test('B-11 AC-2: a room is not offered for one guest over its capacity @BKG-INV-002', async ({
  api,
  admin,
  hotel,
}) => {
  await createRoom(admin, hotel.id, { capacity: 3 });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    ...buildOfferStay(hotel.timeZone),
    guests: 4,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(offers.items).toEqual([]);
});

for (const status of OVERLAPPING) {
  test(`B-11 AC-2: a room with a ${status} booking overlapping the stay is not offered @BKG-INV-001`, async ({
    api,
    admin,
    hotel,
  }) => {
    const booked = await createRoom(admin, hotel.id);
    const free = await createRoom(admin, hotel.id);
    const stay = buildOfferStay(hotel.timeZone);
    await createTestBooking(api, booked.id, { ...stay, status });

    const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(listOfferIds(offers)).toEqual([free.id]);
  });
}

for (const status of NOT_BLOCKING) {
  test(`B-11 AC-2: a room with a ${status} booking of the same stay is offered @BKG-INV-001`, async ({
    api,
    admin,
    hotel,
  }) => {
    const room = await createRoom(admin, hotel.id);
    const stay = buildOfferStay(hotel.timeZone);
    await createTestBooking(api, room.id, {
      ...stay,
      status,
      ...(status === StoredStatus.Rejected ? { rejectionReason: 'QA reason' } : {}),
    });

    const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
    expect(response.status()).toBe(HttpStatus.Ok);

    expect(listOfferIds(offers)).toEqual([room.id]);
  });
}

test('B-11 AC-2: a room whose booking ends on the check-in date is offered @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, {
    checkIn: addDays(stay.checkIn, -2),
    checkOut: stay.checkIn,
  });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([room.id]);
});

test('B-11 AC-2: a room whose booking starts on the check-out date is offered @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, {
    checkIn: stay.checkOut,
    checkOut: addDays(stay.checkOut, 2),
  });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(listOfferIds(offers)).toEqual([room.id]);
});

test('B-11 AC-2: a booking that overlaps only the last night of the stay hides the room @BKG-INV-001', async ({
  api,
  admin,
  hotel,
}) => {
  const room = await createRoom(admin, hotel.id);
  const stay = buildOfferStay(hotel.timeZone);
  await createTestBooking(api, room.id, {
    checkIn: addDays(stay.checkOut, -1),
    checkOut: addDays(stay.checkOut, 2),
  });

  const { response, offers } = await fetchFreeRooms(api, hotel.id, stay);
  expect(response.status()).toBe(HttpStatus.Ok);

  expect(offers.items).toEqual([]);
});
