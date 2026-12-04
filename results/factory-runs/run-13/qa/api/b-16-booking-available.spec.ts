import {
  buildStayQuery,
  CHANGE_ROOM_CAPACITY,
  fetchHotelOptions,
  fetchRoomOptions,
  listHotelOptionIds,
  sendAvailableHotels,
  sendAvailableRooms,
} from '../support/booking-change.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  createCustomerWithPhone,
} from '../support/bookings.ts';
import { generateUnknownId } from '../support/accounts.ts';
import { listOfferIds } from '../support/free-rooms.ts';
import { BOOKING_FROM_TODAY, BOOKING_NIGHTS, test } from '../support/fixtures/booking-change.ts';
import { expect } from '../support/fixtures.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

const CHEAP_PRICE = 100;

test.describe.configure({ timeout: 30_000 });

test('B-16 AC-3: available-hotels lists the hotels of the city with a room free for the stay, by name @BKG-INV-001', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, prefix, home, booking } = cityBooking;
  const second = await createBookableRoom(admin, made, { hotel: { city, name: `${prefix} B` } });
  const first = await createBookableRoom(admin, made, { hotel: { city, name: `${prefix} A` } });
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const { response, page } = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listHotelOptionIds(page)).toEqual([first.hotel.id, second.hotel.id, home.hotel.id]);
  expect(page.items[0]).toMatchObject({ name: first.hotel.name, city });
  expect(page.total).toBe(3);
});

test('B-16 AC-3: hotels of one name are ordered by id', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, prefix, home, booking } = cityBooking;
  const twins = await Promise.all(
    [1, 2, 3].map(() => createBookableRoom(admin, made, { hotel: { city, name: `${prefix} A` } }))
  );
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const { response, page } = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const twinIds = twins.map(twin => twin.hotel.id).sort();
  expect(listHotelOptionIds(page)).toEqual([...twinIds, home.hotel.id]);
});

test('B-16 AC-3: a hotel whose room another customer booked for the stay is not listed, and is for a free stay @BKG-INV-001', async ({
  api,
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, prefix, home, booking } = cityBooking;
  const busy = await createBookableRoom(admin, made, { hotel: { city, name: `${prefix} B` } });
  const other = await createCustomerWithPhone(api, made);
  const taken = buildHotelStay(busy.hotel, 50, BOOKING_NIGHTS);
  await createBooking(api, other.accessToken, buildBookingBody(busy.room.id, taken));
  const free = buildHotelStay(busy.hotel, 70, BOOKING_NIGHTS);

  const forTaken = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(taken, 1),
  });
  const forFree = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(free, 1),
  });

  expect(forTaken.response.status()).toBe(HttpStatus.Ok);
  expect(forFree.response.status()).toBe(HttpStatus.Ok);
  expect(listHotelOptionIds(forTaken.page)).toEqual([home.hotel.id]);
  expect(listHotelOptionIds(forFree.page)).toEqual([busy.hotel.id, home.hotel.id]);
});

test('B-16 AC-3: a hotel with no room for the guests is not listed @BKG-INV-002', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, prefix, home, booking } = cityBooking;
  const small = await createBookableRoom(admin, made, {
    hotel: { city, name: `${prefix} B` },
    room: { capacity: 1 },
  });
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const forTwo = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, CHANGE_ROOM_CAPACITY),
  });
  const forOne = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, 1),
  });

  expect(forTwo.response.status()).toBe(HttpStatus.Ok);
  expect(forOne.response.status()).toBe(HttpStatus.Ok);
  expect(listHotelOptionIds(forTwo.page)).toEqual([home.hotel.id]);
  expect(listHotelOptionIds(forOne.page)).toEqual([small.hotel.id, home.hotel.id]);
});

test('B-16 AC-3: a hotel of another city is not listed', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, home, booking } = cityBooking;
  const elsewhere = await createBookableRoom(admin, made);
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const { response, page } = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(elsewhere.hotel.city).not.toBe(city);
  expect(listHotelOptionIds(page)).toEqual([home.hotel.id]);
});

test('B-16 AC-3: the booking’s own stay is left out: its hotel is listed for its own dates @BKG-INV-001', async ({
  owner,
  cityBooking,
}) => {
  const { city, home, booking } = cityBooking;

  const { response, page } = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery({ checkIn: booking.checkIn, checkOut: booking.checkOut }, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listHotelOptionIds(page)).toEqual([home.hotel.id]);
});

test('B-16 AC-3: available-hotels pages by size and page', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { city, prefix, home, booking } = cityBooking;
  await createBookableRoom(admin, made, { hotel: { city, name: `${prefix} A` } });
  const second = await createBookableRoom(admin, made, { hotel: { city, name: `${prefix} B` } });
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const { response, page } = await fetchHotelOptions(owner, booking.id, {
    city,
    ...buildStayQuery(stay, 1),
    page: 1,
    size: 1,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listHotelOptionIds(page)).toEqual([second.hotel.id]);
  expect(page).toMatchObject({ total: 3, page: 1, size: 1 });
});

test('B-16 AC-3: available-rooms lists the free rooms of the hotel, cheapest first, with the price of the stay @BKG-INV-001', async ({
  api,
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { home, booking } = cityBooking;
  const cheap = await createRoom(admin, home.hotel.id, { pricePerNight: CHEAP_PRICE });
  const busy = await createRoom(admin, home.hotel.id);
  await createRoom(admin, home.hotel.id, { capacity: 1, pricePerNight: CHEAP_PRICE });
  const other = await createCustomerWithPhone(api, made);
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);
  await createBooking(api, other.accessToken, buildBookingBody(busy.id, stay));

  const { response, page } = await fetchRoomOptions(owner, booking.id, {
    hotelId: home.hotel.id,
    ...buildStayQuery(stay, CHANGE_ROOM_CAPACITY),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([cheap.id, home.room.id]);
  expect(page.items[0]).toMatchObject({
    nights: BOOKING_NIGHTS,
    pricePerNight: { amount: CHEAP_PRICE },
    total: { amount: CHEAP_PRICE * BOOKING_NIGHTS },
  });
});

test('B-16 AC-3: available-rooms leaves the booking’s own stay out: its own room is listed for its own dates @BKG-INV-001', async ({
  owner,
  cityBooking,
}) => {
  const { home, booking } = cityBooking;

  const { response, page } = await fetchRoomOptions(owner, booking.id, {
    hotelId: home.hotel.id,
    ...buildStayQuery({ checkIn: booking.checkIn, checkOut: booking.checkOut }, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([home.room.id]);
});

test('B-16 AC-3: available-rooms lists the rooms of another hotel than the booking’s', async ({
  admin,
  made,
  owner,
  cityBooking,
}) => {
  const { home, booking } = cityBooking;
  const elsewhere = await createBookableRoom(admin, made);
  const stay = buildHotelStay(elsewhere.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const { response, page } = await fetchRoomOptions(owner, booking.id, {
    hotelId: elsewhere.hotel.id,
    ...buildStayQuery(stay, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(home.hotel.id).not.toBe(elsewhere.hotel.id);
  expect(listOfferIds(page)).toEqual([elsewhere.room.id]);
});

test('B-16 AC-3: available-rooms of an unknown hotel is 404', async ({ owner, cityBooking }) => {
  const { home, booking } = cityBooking;
  const stay = buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS);

  const response = await sendAvailableRooms(owner, booking.id, {
    hotelId: generateUnknownId(),
    ...buildStayQuery(stay, 1),
  });

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-16 AC-3: available-hotels for a check-in in the past is 422 at checkIn naming BKG-INV-003 @BKG-INV-003', async ({
  owner,
  cityBooking,
}) => {
  const { city, home, booking } = cityBooking;
  const past = buildHotelStay(home.hotel, -1, 2);

  const response = await sendAvailableHotels(owner, booking.id, {
    city,
    ...buildStayQuery(past, 1),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain('checkIn');
});

test('B-16 AC-3: available-rooms for a check-in in the past is 422 at checkIn naming BKG-INV-003 @BKG-INV-003', async ({
  owner,
  cityBooking,
}) => {
  const { home, booking } = cityBooking;
  const past = buildHotelStay(home.hotel, -1, 2);

  const response = await sendAvailableRooms(owner, booking.id, {
    hotelId: home.hotel.id,
    ...buildStayQuery(past, 1),
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain('checkIn');
});

test('B-16 AC-3: available-hotels without a city is 422 at city', async ({
  owner,
  cityBooking,
}) => {
  const { home, booking } = cityBooking;

  const response = await sendAvailableHotels(
    owner,
    booking.id,
    buildStayQuery(buildHotelStay(home.hotel, BOOKING_FROM_TODAY, BOOKING_NIGHTS), 1)
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('city');
});
