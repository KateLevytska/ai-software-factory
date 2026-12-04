import { mergeTests } from '@playwright/test';
import { generateUnknownId } from '../support/accounts.ts';
import {
  buildChangeBody,
  CHANGE_ROOM_CAPACITY,
  EASTERN_ZONE_OFFSET,
  expectBookingUntouched,
  expectCapacityProblem,
  sendBookingChange,
  WESTERN_ZONE_OFFSET,
} from '../support/booking-change.ts';
import { buildLocalInstant } from '../support/dates.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import { createStoredStay } from '../support/booking-list.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  createCustomerWithPhone,
  EASTERN_ZONE,
  readBooking,
  readBookingBody,
  sendBookingCreate,
  WESTERN_ZONE,
} from '../support/bookings.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  BOOKING_FROM_TODAY,
  BOOKING_NIGHTS,
  test as changeFixture,
} from '../support/fixtures/booking-change.ts';
import { createRoom } from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

const test = mergeTests(changeFixture, clockFixture);

const EVENING_BEFORE_MIDNIGHT = '23:30:00';
const MORNING_AFTER_MIDNIGHT = '00:30:00';
const OTHER_PRICE = 700;
const CHANGED_FROM_TODAY = 45;
const CHANGED_NIGHTS = 2;
const TAKEN_FROM_TODAY = 60;
const TAKEN_NIGHTS = 3;
const LIMITS = PRODUCT_CONFIG.domain.stay;

test.describe.configure({ timeout: 30_000 });

/** Stays of the same room that overlap only the booking's own stay [BOOKING_FROM_TODAY, +BOOKING_NIGHTS): all accepted. */
const OWN_STAY_ROWS = [
  { name: 'the same dates', fromToday: BOOKING_FROM_TODAY, nights: BOOKING_NIGHTS },
  { name: 'one day later', fromToday: BOOKING_FROM_TODAY + 1, nights: BOOKING_NIGHTS },
  { name: 'one day earlier', fromToday: BOOKING_FROM_TODAY - 1, nights: BOOKING_NIGHTS },
  { name: 'one night inside it', fromToday: BOOKING_FROM_TODAY + 1, nights: 1 },
  {
    name: 'a longer stay around it',
    fromToday: BOOKING_FROM_TODAY - 1,
    nights: BOOKING_NIGHTS + 2,
  },
];

/** States the customer may change from; the change makes each of them REQUESTED. */
const CHANGEABLE_STATES = [StoredStatus.Confirmed, StoredStatus.NeedsCall];

/** Stays the rules refuse: the field the problem blames, and BKG-INV-003 as the rule. */
const REFUSED_STAYS = [
  { name: 'a check-in yesterday', fromToday: -1, nights: 2, field: 'checkIn' },
  { name: 'a check-out equal to the check-in', fromToday: 40, nights: 0, field: 'checkOut' },
  { name: 'a check-out dated before the check-in', fromToday: 40, nights: -1, field: 'checkOut' },
  {
    name: 'a check-in a day past the booking window',
    fromToday: LIMITS.windowDays + 1,
    nights: 1,
    field: 'checkIn',
  },
  {
    name: 'a stay a night longer than the maximum',
    fromToday: 40,
    nights: LIMITS.maxNights + 1,
    field: 'checkOut',
  },
];

/** Stays at the edge of the rules, accepted. */
const EDGE_STAYS = [
  {
    name: 'a check-in on the final window day',
    fromToday: LIMITS.windowDays,
    nights: 1,
    guests: 1,
  },
  { name: 'a stay lasting the maximum nights', fromToday: 40, nights: LIMITS.maxNights, guests: 1 },
  { name: 'a party filling the room', fromToday: 40, nights: 2, guests: CHANGE_ROOM_CAPACITY },
];

const REFUSED_GUESTS = [
  { name: '0', guests: 0 },
  { name: 'a negative number', guests: -1 },
  { name: 'one above the capacity', guests: CHANGE_ROOM_CAPACITY + 1 },
];

test('B-16 AC-1: the change saves the new room, dates, guests and price and the booking is REQUESTED @BKG-LC-001', async ({
  api,
  admin,
  owner,
  stayRoom,
  booking,
}) => {
  const other = await createRoom(admin, stayRoom.hotel.id, { pricePerNight: OTHER_PRICE });
  const stay = buildHotelStay(stayRoom.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);

  const response = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(other.id, stay, { guests: CHANGE_ROOM_CAPACITY }))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const changed = await readBookingBody(response);
  expect(changed).toMatchObject({
    id: booking.id,
    ...stay,
    nights: CHANGED_NIGHTS,
    guests: CHANGE_ROOM_CAPACITY,
    status: 'REQUESTED',
    room: { id: other.id },
    price: { amount: OTHER_PRICE * CHANGED_NIGHTS, currency: PRODUCT_CONFIG.identity.currency },
  });
  expect(await readBooking(api, owner.token ?? '', booking.id)).toMatchObject({
    ...stay,
    room: { id: other.id },
    price: { amount: OTHER_PRICE * CHANGED_NIGHTS },
  });
});

test('B-16 AC-1: the change moves the booking to a room of another hotel @BKG-LC-001', async ({
  admin,
  made,
  owner,
  booking,
}) => {
  const elsewhere = await createBookableRoom(admin, made);
  const stay = buildHotelStay(elsewhere.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);

  const response = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(elsewhere.room.id, stay))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await readBookingBody(response)).toMatchObject({
    id: booking.id,
    hotel: { id: elsewhere.hotel.id },
    room: { id: elsewhere.room.id },
    status: 'REQUESTED',
  });
});

for (const status of CHANGEABLE_STATES) {
  test(`B-16 AC-1: a ${status} booking is REQUESTED again after the change @BKG-LC-001`, async ({
    api,
    customer,
    owner,
    stayRoom,
  }) => {
    const stored = await createStoredStay(
      api,
      { stayRoom, customerId: customer.user.id },
      { status, fromToday: BOOKING_FROM_TODAY, nights: BOOKING_NIGHTS }
    );
    expect(stored.status).toBe(status);
    const stay = buildHotelStay(stayRoom.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);

    const response = await sendBookingChange(
      owner,
      stored.id,
      buildChangeBody(buildBookingBody(stayRoom.room.id, stay))
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject({ ...stay, status: 'REQUESTED' });
    expect((await readBooking(api, owner.token ?? '', stored.id)).status).toBe('REQUESTED');
  });
}

test('B-16 AC-1: the former stay is offered to others after the change @BKG-INV-001', async ({
  api,
  made,
  owner,
  stayRoom,
  booking,
}) => {
  const former = { checkIn: booking.checkIn, checkOut: booking.checkOut };
  const moved = buildHotelStay(stayRoom.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);
  const other = await createCustomerWithPhone(api, made);
  const blocked = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, former)
  );
  expect(blocked.status()).toBe(HttpStatus.Conflict);
  const change = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(stayRoom.room.id, moved))
  );
  expect(change.status(), await change.text()).toBe(HttpStatus.Ok);

  const response = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, former)
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await readBookingBody(response)).toMatchObject({ ...former, status: 'REQUESTED' });
});

const CHANGE_PREFLIGHT_ROWS = [
  { name: 'PUT /bookings/{id}', method: 'PUT', path: 'bookings/any-id' },
  { name: 'POST /bookings/{id}/cancel', method: 'POST', path: 'bookings/any-id/cancel' },
];

for (const row of CHANGE_PREFLIGHT_ROWS) {
  test(`B-16 AC-1: the web client may send ${row.name}`, async ({ api }) => {
    const response = await sendPreflight(api, row.path, row.method);

    expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
    expectWebClientAllowed(response, row.method);
  });
}

for (const row of OWN_STAY_ROWS) {
  test(`B-16 AC-2: a change to ${row.name}, overlapping only its own stay, is accepted @BKG-INV-001`, async ({
    owner,
    stayRoom,
    booking,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const response = await sendBookingChange(
      owner,
      booking.id,
      buildChangeBody(buildBookingBody(stayRoom.room.id, stay, { guests: CHANGE_ROOM_CAPACITY }))
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject({
      ...stay,
      nights: row.nights,
      guests: CHANGE_ROOM_CAPACITY,
      room: { id: stayRoom.room.id },
    });
  });
}

test('B-16 AC-2: a stay overlapping a booking of another customer is 409 naming BKG-INV-001 and changes nothing @BKG-INV-001', async ({
  api,
  made,
  owner,
  stayRoom,
  booking,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const taken = buildHotelStay(stayRoom.hotel, TAKEN_FROM_TODAY, TAKEN_NIGHTS);
  await createBooking(api, other.accessToken, buildBookingBody(stayRoom.room.id, taken));
  const overlapping = buildHotelStay(stayRoom.hotel, TAKEN_FROM_TODAY - 1, 2);

  const refused = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(stayRoom.room.id, overlapping))
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  await expectBookingUntouched(api, owner.token ?? '', booking);
});

test('B-16 AC-2: a stay touching a booking of another customer is accepted @BKG-INV-001', async ({
  api,
  made,
  owner,
  stayRoom,
  booking,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const taken = buildHotelStay(stayRoom.hotel, TAKEN_FROM_TODAY, TAKEN_NIGHTS);
  await createBooking(api, other.accessToken, buildBookingBody(stayRoom.room.id, taken));
  const touching = buildHotelStay(stayRoom.hotel, TAKEN_FROM_TODAY + TAKEN_NIGHTS, 2);

  const response = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(stayRoom.room.id, touching))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await readBookingBody(response)).toMatchObject({ ...touching });
});

for (const row of REFUSED_STAYS) {
  test(`B-16 AC-2: ${row.name} is 422 at ${row.field} naming BKG-INV-003 and changes nothing @BKG-INV-003`, async ({
    api,
    owner,
    stayRoom,
    booking,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const refused = await sendBookingChange(
      owner,
      booking.id,
      buildChangeBody(buildBookingBody(stayRoom.room.id, stay))
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    const problem = await readProblem(refused);
    expect(problem.rule).toBe(RuleId.BkgInv003);
    expect(listProblemFields(problem)).toContain(row.field);
    await expectBookingUntouched(api, owner.token ?? '', booking);
  });
}

for (const row of EDGE_STAYS) {
  test(`B-16 AC-2: ${row.name} is accepted @BKG-INV-003`, async ({ owner, stayRoom, booking }) => {
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const response = await sendBookingChange(
      owner,
      booking.id,
      buildChangeBody(buildBookingBody(stayRoom.room.id, stay, { guests: row.guests }))
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await readBookingBody(response)).toMatchObject({
      ...stay,
      nights: row.nights,
      guests: row.guests,
    });
  });
}

for (const row of REFUSED_GUESTS) {
  test(`B-16 AC-2: guests ${row.name} are 422 at guests and change nothing @BKG-INV-002`, async ({
    api,
    owner,
    stayRoom,
    booking,
  }) => {
    const refused = await sendBookingChange(
      owner,
      booking.id,
      buildChangeBody(
        buildBookingBody(
          stayRoom.room.id,
          { checkIn: booking.checkIn, checkOut: booking.checkOut },
          { guests: row.guests }
        )
      )
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain('guests');
    await expectBookingUntouched(api, owner.token ?? '', booking);
  });
}

test('B-16 AC-2: guests above the capacity name BKG-INV-002 and the capacity @BKG-INV-002', async ({
  owner,
  stayRoom,
  booking,
}) => {
  const refused = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(
      buildBookingBody(
        stayRoom.room.id,
        { checkIn: booking.checkIn, checkOut: booking.checkOut },
        { guests: CHANGE_ROOM_CAPACITY + 1 }
      )
    )
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  await expectCapacityProblem(refused, CHANGE_ROOM_CAPACITY);
});

test('B-16 AC-2: an unknown room is 404 and changes nothing', async ({
  api,
  owner,
  stayRoom,
  booking,
}) => {
  const stay = buildHotelStay(stayRoom.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);

  const refused = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(generateUnknownId(), stay))
  );

  expect(refused.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(refused)).status).toBe(HttpStatus.NotFound);
  await expectBookingUntouched(api, owner.token ?? '', booking);
});

test('B-16 AC-2: two bookings changed at once to one free stay of a room: exactly one is accepted @BKG-INV-001', async ({
  api,
  admin,
  made,
  customer,
  stayRoom,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const target = await createRoom(admin, stayRoom.hotel.id);
  const first = await createBooking(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 20, 2))
  );
  const second = await createBooking(
    api,
    other.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 24, 2))
  );
  const stay = buildHotelStay(stayRoom.hotel, CHANGED_FROM_TODAY, CHANGED_NIGHTS);
  const body = buildChangeBody(buildBookingBody(target.id, stay));

  const responses = await Promise.all([
    sendBookingChange({ api, token: customer.accessToken }, first.id, body),
    sendBookingChange({ api, token: other.accessToken }, second.id, body),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Ok,
    HttpStatus.Conflict,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect((await readProblem(refused!)).rule).toBe(RuleId.BkgInv001);
});

test('B-16 AC-2: a change to the own today of a hotel behind UTC is accepted just before its midnight @BKG-INV-004', async ({
  owner,
  clock,
  createZonedBooking,
}) => {
  const { home, booking } = await createZonedBooking(WESTERN_ZONE);
  const today = buildHotelStay(home.hotel, 0, 1);
  await clock.setNow(
    buildLocalInstant(today.checkIn, EVENING_BEFORE_MIDNIGHT, WESTERN_ZONE_OFFSET)
  );

  const response = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(home.room.id, today))
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await readBookingBody(response)).toMatchObject({ ...today });
});

test('B-16 AC-2: a change to yesterday of a hotel ahead of UTC is 422 at checkIn just after its midnight, though UTC still has that day @BKG-INV-004', async ({
  api,
  owner,
  clock,
  createZonedBooking,
}) => {
  const { home, booking } = await createZonedBooking(EASTERN_ZONE);
  const yesterday = buildHotelStay(home.hotel, 0, 1);
  await clock.setNow(
    buildLocalInstant(yesterday.checkOut, MORNING_AFTER_MIDNIGHT, EASTERN_ZONE_OFFSET)
  );

  const refused = await sendBookingChange(
    owner,
    booking.id,
    buildChangeBody(buildBookingBody(home.room.id, yesterday))
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(refused);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain('checkIn');
  await expectBookingUntouched(api, owner.token ?? '', booking);
});
