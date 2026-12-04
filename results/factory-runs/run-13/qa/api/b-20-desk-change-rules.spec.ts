import { CHANGE_ROOM_CAPACITY, expectCapacityProblem } from '../support/booking-change.ts';
import { buildHotelStay } from '../support/bookings.ts';
import {
  buildDeskChange,
  createConfirmedDeskBooking,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  expectDeskUntouched,
  fetchDeskChange,
  sendDeskChange,
  type DeskChange,
} from '../support/desk-change.ts';
import { createCustomerStay, createNamedCustomer, type DeskBooking } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { createRoom } from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

test.describe.configure({ timeout: 30_000 });

const DESK_STAY_RULES = PRODUCT_CONFIG.domain.stay;
const HELD_FROM_TODAY = 60;
const HELD_NIGHTS = 3;
/** Where the booking of `createConfirmedDeskBooking` starts and how long it is (`createStayInState`). */
const OWN_FROM_TODAY = 20;
const OWN_NIGHTS = 2;

/** Changes that touch only the booking's own stay: accepted whatever the room's other bookings. */
const OWN_STAY_CHANGES: { name: string; change: DeskChange }[] = [
  { name: 'the same dates', change: { fromToday: OWN_FROM_TODAY, nights: OWN_NIGHTS } },
  { name: 'one day later', change: { fromToday: OWN_FROM_TODAY + 1, nights: OWN_NIGHTS } },
  { name: 'one day earlier', change: { fromToday: OWN_FROM_TODAY - 1, nights: OWN_NIGHTS } },
];

/** Stays the rules refuse: the field the problem names, BKG-INV-003 the rule. */
const REFUSED_DESK_STAYS: { name: string; change: DeskChange; field: string }[] = [
  { name: 'a check-in yesterday', change: { fromToday: -1, nights: 2 }, field: 'checkIn' },
  {
    name: 'a check-out that is the check-in date',
    change: { fromToday: 40, nights: 0 },
    field: 'checkOut',
  },
  {
    name: 'a check-out dated earlier than the check-in',
    change: { fromToday: 40, nights: -1 },
    field: 'checkOut',
  },
  {
    name: 'a check-in one day beyond the booking window',
    change: { fromToday: DESK_STAY_RULES.windowDays + 1, nights: 1 },
    field: 'checkIn',
  },
  {
    name: 'a stay one night over the longest allowed',
    change: { fromToday: 40, nights: DESK_STAY_RULES.maxNights + 1 },
    field: 'checkOut',
  },
];

/** Stays at the edge of the rules: accepted. */
const EDGE_DESK_STAYS: { name: string; change: DeskChange }[] = [
  {
    name: 'a check-in at the very end of the booking window',
    change: { fromToday: DESK_STAY_RULES.windowDays, nights: 1 },
  },
  {
    name: 'the longest allowed stay',
    change: { fromToday: 40, nights: DESK_STAY_RULES.maxNights },
  },
  {
    name: 'guests equal to the room capacity',
    change: { fromToday: 40, nights: 2, guests: CHANGE_ROOM_CAPACITY },
  },
];

test('B-20 AC-2: a room of another hotel is 403 naming BKG-DESK-001 and nothing changes @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
  otherDesk,
}) => {
  const before = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);

  const refused = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId: before.id },
    buildDeskChange(frontDesk, {
      roomId: otherDesk.room.id,
      fromToday: DESK_MOVED_FROM_TODAY,
      nights: DESK_MOVED_NIGHTS,
    })
  );

  expect(refused.status()).toBe(HttpStatus.Forbidden);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgDesk001);
  await expectDeskUntouched(api, frontDesk.token, before);
});

test('B-20 AC-2: a room of the same hotel is accepted where a room of another hotel is not @BKG-DESK-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  const sibling = await createRoom(admin, frontDesk.hotel.id);

  const { response } = await fetchDeskChange(api, frontDesk, {
    customerId: customer.user.id,
    change: { roomId: sibling.id, fromToday: DESK_MOVED_FROM_TODAY, nights: DESK_MOVED_NIGHTS },
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({
    hotel: { id: frontDesk.hotel.id },
    room: { id: sibling.id },
  });
});

test('B-20 AC-2: a stay overlapping a booking of another customer is 409 naming BKG-INV-001 and nothing changes @BKG-INV-001', async ({
  api,
  made,
  customer,
  frontDesk,
}) => {
  const before = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const other = await createNamedCustomer(api, made, { lastName: 'Taken' });
  await createCustomerStay(api, frontDesk, {
    customerId: other.id,
    status: StoredStatus.Confirmed,
    fromToday: HELD_FROM_TODAY,
    nights: HELD_NIGHTS,
  });

  const refused = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId: before.id },
    buildDeskChange(frontDesk, { fromToday: HELD_FROM_TODAY - 1, nights: 2 })
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  await expectDeskUntouched(api, frontDesk.token, before);
});

test('B-20 AC-2: a stay touching a booking of another customer is accepted @BKG-INV-001', async ({
  api,
  made,
  customer,
  frontDesk,
}) => {
  const other = await createNamedCustomer(api, made, { lastName: 'Touching' });
  await createCustomerStay(api, frontDesk, {
    customerId: other.id,
    status: StoredStatus.Confirmed,
    fromToday: HELD_FROM_TODAY,
    nights: HELD_NIGHTS,
  });
  const touching = { fromToday: HELD_FROM_TODAY + HELD_NIGHTS, nights: 2 };

  const { response } = await fetchDeskChange(api, frontDesk, {
    customerId: customer.user.id,
    change: touching,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({
    ...buildHotelStay(frontDesk.hotel, touching.fromToday, touching.nights),
  });
});

for (const row of OWN_STAY_CHANGES)
  test(`B-20 AC-2: a change to ${row.name}, overlapping only its own stay, is accepted @BKG-INV-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const { response } = await fetchDeskChange(api, frontDesk, {
      customerId: customer.user.id,
      change: row.change,
    });

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await response.json()).toMatchObject({
      ...buildHotelStay(frontDesk.hotel, row.change.fromToday, row.change.nights),
    });
  });

for (const row of REFUSED_DESK_STAYS)
  test(`B-20 AC-2: ${row.name} is 422 at ${row.field} naming BKG-INV-003 and nothing changes @BKG-INV-003`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const before = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);

    const refused = await sendDeskChange(
      api,
      { token: frontDesk.token, bookingId: before.id },
      buildDeskChange(frontDesk, row.change)
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    const problem = await readProblem(refused);
    expect(problem.rule).toBe(RuleId.BkgInv003);
    expect(listProblemFields(problem)).toContain(row.field);
    await expectDeskUntouched(api, frontDesk.token, before);
  });

for (const row of EDGE_DESK_STAYS)
  test(`B-20 AC-2: ${row.name} is accepted @BKG-INV-003`, async ({ api, customer, frontDesk }) => {
    const { before, response } = await fetchDeskChange(api, frontDesk, {
      change: row.change,
      customerId: customer.user.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const saved = (await response.json()) as DeskBooking;
    expect(saved.guests).toBe(row.change.guests ?? before.guests);
    expect(saved).toMatchObject({
      nights: row.change.nights,
      ...buildHotelStay(frontDesk.hotel, row.change.fromToday, row.change.nights),
    });
  });

test('B-20 AC-2: 0 guests is 422 at guests and nothing changes @BKG-INV-002', async ({
  api,
  customer,
  frontDesk,
}) => {
  const before = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);

  const refused = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId: before.id },
    buildDeskChange(frontDesk, { fromToday: OWN_FROM_TODAY, nights: OWN_NIGHTS, guests: 0 })
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('guests');
  await expectDeskUntouched(api, frontDesk.token, before);
});

test('B-20 AC-2: guests above the capacity are 422 at guests naming BKG-INV-002 and the capacity, and nothing changes @BKG-INV-002', async ({
  api,
  customer,
  frontDesk,
}) => {
  const before = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);

  const refused = await sendDeskChange(
    api,
    { token: frontDesk.token, bookingId: before.id },
    buildDeskChange(frontDesk, {
      fromToday: OWN_FROM_TODAY,
      nights: OWN_NIGHTS,
      guests: CHANGE_ROOM_CAPACITY + 1,
    })
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  await expectCapacityProblem(refused, CHANGE_ROOM_CAPACITY);
  await expectDeskUntouched(api, frontDesk.token, before);
});

test('B-20 AC-2: two bookings changed at once to one free stay of a room: exactly one is accepted @BKG-INV-001', async ({
  api,
  admin,
  made,
  customer,
  frontDesk,
}) => {
  const other = await createNamedCustomer(api, made, { lastName: 'Racing' });
  const first = await createConfirmedDeskBooking(api, frontDesk, customer.user.id);
  const secondId = await createCustomerStay(api, frontDesk, {
    customerId: other.id,
    status: StoredStatus.Confirmed,
    fromToday: OWN_FROM_TODAY + 10,
    nights: OWN_NIGHTS,
  });
  const target = await createRoom(admin, frontDesk.hotel.id);
  const body = buildDeskChange(frontDesk, {
    roomId: target.id,
    fromToday: DESK_MOVED_FROM_TODAY,
    nights: DESK_MOVED_NIGHTS,
  });

  const responses = await Promise.all([
    sendDeskChange(api, { token: frontDesk.token, bookingId: first.id }, body),
    sendDeskChange(api, { token: frontDesk.token, bookingId: secondId }, body),
  ]);

  const statuses = responses.map(response => response.status()).sort();
  expect(statuses).toEqual([HttpStatus.Ok, HttpStatus.Conflict]);
  const problems = await Promise.all(
    responses
      .filter(response => hasStatus(response, HttpStatus.Conflict))
      .map(response => readProblem(response))
  );
  expect(problems.map(problem => problem.rule)).toEqual([RuleId.BkgInv001]);
});
