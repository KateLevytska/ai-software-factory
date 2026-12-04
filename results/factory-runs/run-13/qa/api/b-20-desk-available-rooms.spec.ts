import { buildStayQuery, CHANGE_ROOM_CAPACITY } from '../support/booking-change.ts';
import { buildHotelStay } from '../support/bookings.ts';
import {
  createConfirmedDeskBooking,
  fetchDeskRooms,
  sendDeskRooms,
} from '../support/desk-change.ts';
import { createCustomerStay, createNamedCustomer, type DeskBooking } from '../support/desk.ts';
import { listOfferIds, StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { createRoom } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

test.describe.configure({ timeout: 30_000 });

const LOW_PRICE = 100;
const BUSY_FROM_TODAY = 50;
const BUSY_NIGHTS = 2;

/** Who asks (the receptionist of the hotel) and about which booking. */
function buildCall(token: string, booking: DeskBooking) {
  return { token, bookingId: booking.id };
}

test('B-20 AC-3: available-rooms lists the free rooms of the booking’s hotel for the stay and guests, cheapest first, with the price of the stay @BKG-INV-001', async ({
  api,
  admin,
  made,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const cheap = await createRoom(admin, frontDesk.hotel.id, { pricePerNight: LOW_PRICE });
  const busy = await createRoom(admin, frontDesk.hotel.id);
  await createRoom(admin, frontDesk.hotel.id, { capacity: 1, pricePerNight: LOW_PRICE });
  const other = await createNamedCustomer(api, made, { lastName: 'Busy' });
  await createCustomerStay(api, frontDesk, {
    customerId: other.id,
    status: StoredStatus.Confirmed,
    roomId: busy.id,
    fromToday: BUSY_FROM_TODAY,
    nights: BUSY_NIGHTS,
  });
  const stay = buildHotelStay(frontDesk.hotel, BUSY_FROM_TODAY, BUSY_NIGHTS);

  const { response, page } = await fetchDeskRooms(
    api,
    buildCall(frontDesk.token, booking),
    buildStayQuery(stay, CHANGE_ROOM_CAPACITY)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([cheap.id, frontDesk.room.id]);
  expect(page.items[0]).toMatchObject({
    nights: BUSY_NIGHTS,
    pricePerNight: { amount: LOW_PRICE },
    total: { amount: LOW_PRICE * BUSY_NIGHTS },
  });
});

test('B-20 AC-3: a room too small for the guests is not listed, and is for fewer guests @BKG-INV-002', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const small = await createRoom(admin, frontDesk.hotel.id, { capacity: 1 });
  const stay = buildHotelStay(frontDesk.hotel, BUSY_FROM_TODAY, BUSY_NIGHTS);
  const call = buildCall(frontDesk.token, booking);

  const forTwo = await fetchDeskRooms(api, call, buildStayQuery(stay, CHANGE_ROOM_CAPACITY));
  const forOne = await fetchDeskRooms(api, call, buildStayQuery(stay, 1));

  expect(forTwo.response.status()).toBe(HttpStatus.Ok);
  expect(forOne.response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(forTwo.page)).toEqual([frontDesk.room.id]);
  expect([...listOfferIds(forOne.page)].sort()).toEqual([small.id, frontDesk.room.id].sort());
});

test('B-20 AC-3: the booking’s own stay is left out: its own room is listed for its own dates @BKG-INV-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);

  const { response, page } = await fetchDeskRooms(
    api,
    buildCall(frontDesk.token, booking),
    buildStayQuery({ checkIn: booking.checkIn, checkOut: booking.checkOut }, 1)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([frontDesk.room.id]);
});

test('B-20 AC-3: a room booked by another customer for those dates is not listed @BKG-INV-001', async ({
  api,
  made,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const other = await createNamedCustomer(api, made, { lastName: 'Taker' });
  await createCustomerStay(api, frontDesk, {
    customerId: other.id,
    status: StoredStatus.Confirmed,
    fromToday: BUSY_FROM_TODAY,
    nights: BUSY_NIGHTS,
  });

  const { response, page } = await fetchDeskRooms(
    api,
    buildCall(frontDesk.token, booking),
    buildStayQuery(buildHotelStay(frontDesk.hotel, BUSY_FROM_TODAY, BUSY_NIGHTS), 1)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([]);
  expect(page.total).toBe(0);
});

test('B-20 AC-3: the rooms of another hotel are never listed', async ({
  api,
  customer,
  frontDesk,
  otherDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const stay = buildHotelStay(frontDesk.hotel, BUSY_FROM_TODAY, BUSY_NIGHTS);

  const { response, page } = await fetchDeskRooms(
    api,
    buildCall(frontDesk.token, booking),
    buildStayQuery(stay, 1)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([frontDesk.room.id]);
  expect(listOfferIds(page)).not.toContain(otherDesk.room.id);
});

test('B-20 AC-3: available-rooms pages by size and page', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  await createRoom(admin, frontDesk.hotel.id, { pricePerNight: LOW_PRICE });
  const stay = buildHotelStay(frontDesk.hotel, BUSY_FROM_TODAY, BUSY_NIGHTS);

  const { response, page } = await fetchDeskRooms(api, buildCall(frontDesk.token, booking), {
    ...buildStayQuery(stay, 1),
    page: 1,
    size: 1,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(page)).toEqual([frontDesk.room.id]);
  expect(page).toMatchObject({ total: 2, page: 1, size: 1 });
});

test('B-20 AC-3: a check-in in the past is 422 at checkIn naming BKG-INV-003 @BKG-INV-003', async ({
  api,
  customer,
  frontDesk,
}) => {
  const booking = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const past = buildHotelStay(frontDesk.hotel, -1, 2);

  const response = await sendDeskRooms(
    api,
    buildCall(frontDesk.token, booking),
    buildStayQuery(past, 1)
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain('checkIn');
});
