import type { APIRequestContext } from '@playwright/test';
import type { Made } from '../support/accounts.ts';
import { generateUnknownId } from '../support/accounts.ts';
import { buildPhone, StoredStatus } from '../support/free-rooms.ts';
import {
  createCustomerStay,
  createNamedCustomer,
  createStatesOfDesk,
  createStaysOnDays,
  createVisitorStay,
  expectDeskIds,
  fetchDeskList,
  sendDeskList,
  type DeskQuery,
  type FrontDesk,
} from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { buildLetterToken, createRoom } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';

const LETTERS_BEFORE_PART = 2;
const PART_LENGTH = 6;
const PHONE_SKIPPED = 4;

/** The states asked for, and the states of the bookings the desk lists then. */
const STATUS_ROWS = [
  { asked: ['REQUESTED'], listed: ['REQUESTED'] },
  { asked: ['REQUESTED', 'NEEDS_CALL'], listed: ['REQUESTED', 'NEEDS_CALL'] },
  { asked: ['CONFIRMED'], listed: ['CONFIRMED'] },
  { asked: ['IN_PROGRESS'], listed: ['IN_PROGRESS'] },
  {
    asked: ['CONFIRMED', 'COMPLETED', 'IN_PROGRESS'],
    listed: ['CONFIRMED', 'COMPLETED', 'IN_PROGRESS'],
  },
  { asked: ['REJECTED', 'CANCELLED'], listed: ['REJECTED', 'CANCELLED'] },
  { asked: ['COMPLETED'], listed: ['COMPLETED'] },
];

interface Guests {
  customer: { id: string; firstName: string; lastName: string; phone?: string };
  visitor: { id: string; firstName: string; lastName: string; phone: string };
}

/** What the guest filter is given, taken from the guests of a booking: a part of one name or phone. */
const GUEST_ROWS = [
  {
    name: 'a part of a customer’s last name, in capitals',
    pick: (guests: Guests) =>
      guests.customer.lastName.slice(LETTERS_BEFORE_PART, PART_LENGTH).toUpperCase(),
    target: 'customer',
  },
  {
    name: 'a part of a customer’s first name',
    pick: (guests: Guests) => guests.customer.firstName.slice(LETTERS_BEFORE_PART, PART_LENGTH),
    target: 'customer',
  },
  {
    name: 'a part of a customer’s phone',
    pick: (guests: Guests) =>
      guests.customer.phone!.slice(PHONE_SKIPPED, PHONE_SKIPPED + PART_LENGTH),
    target: 'customer',
  },
  {
    name: 'a part of a visitor’s last name, in capitals',
    pick: (guests: Guests) =>
      guests.visitor.lastName.slice(LETTERS_BEFORE_PART, PART_LENGTH).toUpperCase(),
    target: 'visitor',
  },
  {
    name: 'a part of a visitor’s phone',
    pick: (guests: Guests) =>
      guests.visitor.phone.slice(PHONE_SKIPPED, PHONE_SKIPPED + PART_LENGTH),
    target: 'visitor',
  },
];

/** A booking the desk does not serve, or a hotel or room nobody has: the filter is answered 404. */
const NOT_THEIRS_ROWS = [
  {
    name: 'a hotel of another receptionist',
    buildQuery: (_own: FrontDesk, other: FrontDesk): DeskQuery => ({ hotelId: other.hotel.id }),
  },
  {
    name: 'a hotel nobody has',
    buildQuery: (): DeskQuery => ({ hotelId: generateUnknownId() }),
  },
  {
    name: 'a room of another receptionist’s hotel',
    buildQuery: (_own: FrontDesk, other: FrontDesk): DeskQuery => ({ roomId: other.room.id }),
  },
  {
    name: 'a room nobody has',
    buildQuery: (): DeskQuery => ({ roomId: generateUnknownId() }),
  },
];

/** A customer and a visitor, each with a booking of the desk's hotel; the customer has a phone. */
async function createGuestStays(
  api: APIRequestContext,
  made: Made,
  desk: FrontDesk
): Promise<Guests> {
  const customer = await createNamedCustomer(api, made, {
    firstName: buildLetterToken(),
    lastName: buildLetterToken(),
    phone: buildPhone(),
  });
  const [customerStay] = await createStaysOnDays(api, desk, {
    customerId: customer.id,
    days: [10],
  });
  const visitor = await createVisitorStay(api, desk, {
    status: StoredStatus.Confirmed,
    fromToday: 20,
    nights: 1,
  });
  return { customer: { ...customer, id: customerStay! }, visitor };
}

test('B-18 AC-3: the room narrows the list to its bookings @BKG-DESK-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  const secondRoom = await createRoom(admin, frontDesk.hotel.id);
  const [firstStay] = await createStaysOnDays(api, frontDesk, {
    customerId: customer.user.id,
    days: [10],
  });
  const secondStay = await createCustomerStay(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.Confirmed,
    fromToday: 10,
    nights: 1,
    roomId: secondRoom.id,
  });

  const first = await fetchDeskList(api, frontDesk.token, { roomId: frontDesk.room.id });
  const second = await fetchDeskList(api, frontDesk.token, { roomId: secondRoom.id });

  expect(first.response.status()).toBe(HttpStatus.Ok);
  expect(first.ids).toEqual([firstStay]);
  expect(second.response.status()).toBe(HttpStatus.Ok);
  expect(second.ids).toEqual([secondStay]);
});

test('B-18 AC-3: the own hotel as the filter lists its bookings @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const ids = await createStaysOnDays(api, frontDesk, {
    customerId: customer.user.id,
    days: [10, 20],
  });

  const listed = await fetchDeskList(api, frontDesk.token, { hotelId: frontDesk.hotel.id });

  expect(listed.response.status()).toBe(HttpStatus.Ok);
  expect(listed.ids).toEqual(ids);
});

for (const row of STATUS_ROWS)
  test(`B-18 AC-3: the states ${row.asked.join(' and ')} list the bookings in those states @BKG-DESK-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const idOfState = await createStatesOfDesk(api, frontDesk, customer.user.id);

    const listed = await fetchDeskList(api, frontDesk.token, { status: row.asked });

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect([...listed.ids].sort()).toEqual(row.listed.map(state => idOfState.get(state)!).sort());
    expect(listed.page.items.map(item => item.status).sort()).toEqual([...row.listed].sort());
    expect(listed.page.total).toBe(row.listed.length);
  });

for (const row of GUEST_ROWS)
  test(`B-18 AC-3: ${row.name} narrows the list to that guest @BKG-DESK-001`, async ({
    api,
    made,
    frontDesk,
  }) => {
    const guests = await createGuestStays(api, made, frontDesk);
    expect(await expectDeskIds(api, frontDesk.token)).toHaveLength(2);
    const expected = row.target === 'customer' ? guests.customer.id : guests.visitor.id;

    const listed = await fetchDeskList(api, frontDesk.token, { guest: row.pick(guests) });

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual([expected]);
  });

test('B-18 AC-3: a guest part nobody has lists nothing @BKG-DESK-001', async ({
  api,
  made,
  frontDesk,
}) => {
  await createGuestStays(api, made, frontDesk);
  expect(await expectDeskIds(api, frontDesk.token)).toHaveLength(2);

  const listed = await fetchDeskList(api, frontDesk.token, { guest: buildLetterToken() });

  expect(listed.response.status()).toBe(HttpStatus.Ok);
  expect(listed.ids).toEqual([]);
  expect(listed.page.total).toBe(0);
});

for (const row of NOT_THEIRS_ROWS)
  test(`B-18 AC-3: ${row.name} as the filter is answered 404 and lists nothing @BKG-AUTH-001`, async ({
    api,
    customer,
    frontDesk,
    otherDesk,
  }) => {
    await createStaysOnDays(api, otherDesk, { customerId: customer.user.id, days: [10] });

    const response = await sendDeskList(api, frontDesk.token, row.buildQuery(frontDesk, otherDesk));

    expect(response.status()).toBe(HttpStatus.NotFound);
    const problem = await readProblem(response);
    expect(problem.status).toBe(HttpStatus.NotFound);
    expect(problem).not.toHaveProperty('items');
  });
