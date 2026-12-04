import { buildStay } from '../support/dates.ts';
import {
  createCustomerStay,
  createNamedCustomer,
  createVisitorStay,
  fetchDeskBooking,
  fetchDeskList,
} from '../support/desk.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { buildPhone, StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus } from '../support/http.ts';

const STAY_START_DAY = 10;
const FIELDS_STAY_NIGHTS = 3;
const PARTY = 2;

test('B-18 AC-4: a booking shows its dates, nights, room and guests @BKG-DESK-001', async ({
  api,
  frontDesk,
}) => {
  const stay = buildStay({
    timeZone: frontDesk.hotel.timeZone,
    fromToday: STAY_START_DAY,
    nights: FIELDS_STAY_NIGHTS,
  });
  const visitor = await createVisitorStay(api, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: STAY_START_DAY,
    nights: FIELDS_STAY_NIGHTS,
    guests: PARTY,
  });

  const listed = await fetchDeskList(api, frontDesk.token);
  const [item] = listed.page.items;
  expect(listed.response.status()).toBe(HttpStatus.Ok);

  expect(item).toMatchObject({
    id: visitor.id,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    nights: FIELDS_STAY_NIGHTS,
    guests: PARTY,
    status: 'CONFIRMED',
    room: {
      id: frontDesk.room.id,
      name: frontDesk.room.name,
      category: frontDesk.room.category,
    },
  });
});

/** A customer's account with a phone, and one without: what the desk shows as the guest's phone. */
const CUSTOMER_ROWS = [
  {
    name: 'a customer is shown as a customer with first and last name and the phone of the account',
    buildPhone: (): string | undefined => buildPhone(),
  },
  {
    name: 'a customer whose account has no phone is shown without one',
    buildPhone: (): string | undefined => undefined,
  },
];

for (const row of CUSTOMER_ROWS)
  test(`B-18 AC-4: ${row.name} @BKG-DESK-001`, async ({ api, made, frontDesk }) => {
    const phone = row.buildPhone();
    const customer = await createNamedCustomer(api, made, {
      lastName: buildLetterToken(),
      ...(phone === undefined ? {} : { phone }),
    });
    await createCustomerStay(api, frontDesk, {
      customerId: customer.id,
      status: StoredStatus.Confirmed,
      fromToday: STAY_START_DAY,
      nights: 1,
    });

    const listed = await fetchDeskList(api, frontDesk.token);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.page.items[0]?.guest).toEqual({
      kind: 'CUSTOMER',
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: phone ?? null,
    });
  });

test('B-18 AC-4: a visitor is shown as a visitor with first and last name and the phone @BKG-DESK-001', async ({
  api,
  frontDesk,
}) => {
  const visitor = await createVisitorStay(api, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: STAY_START_DAY,
    nights: 1,
  });

  const listed = await fetchDeskList(api, frontDesk.token);
  const [item] = listed.page.items;
  expect(listed.response.status()).toBe(HttpStatus.Ok);

  expect(item?.guest).toEqual({
    kind: 'VISITOR',
    firstName: visitor.firstName,
    lastName: visitor.lastName,
    phone: visitor.phone,
  });
});

test('B-18 AC-4: the booking read alone shows what the list shows @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const id = await createCustomerStay(api, frontDesk, {
    customerId: customer.user.id,
    status: StoredStatus.NeedsCall,
    fromToday: STAY_START_DAY,
    nights: FIELDS_STAY_NIGHTS,
  });

  const listed = await fetchDeskList(api, frontDesk.token);
  const read = await fetchDeskBooking(api, frontDesk.token, id);

  expect(read.response.status()).toBe(HttpStatus.Ok);
  expect(read.booking).toEqual(listed.page.items[0]);
  expect(read.booking).toMatchObject({ id, status: 'NEEDS_CALL', nights: FIELDS_STAY_NIGHTS });
});
