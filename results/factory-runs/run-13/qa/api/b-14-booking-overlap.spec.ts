import { addDays } from '../support/dates.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  createCustomerWithPhone,
  createStoredBooking,
  expectOneCreatedRestRefused,
  readBookingBody,
  sendBookingCreate,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';
import { FIRST_DAY, FIRST_NIGHTS, OVERLAPS, TOUCHING } from '../support/stay-rules.ts';

const RACING_CUSTOMERS = 5;

const BLOCKING = [StoredStatus.Requested, StoredStatus.NeedsCall, StoredStatus.Confirmed];
const RELEASING = [
  { status: StoredStatus.Cancelled, rejectionReason: undefined },
  { status: StoredStatus.Rejected, rejectionReason: 'No room that night' },
];

test.describe.configure({ timeout: 30_000 });

for (const row of OVERLAPS) {
  test(`B-14 AC-4: a stay overlapping a booking ${row.name} is 409 naming BKG-INV-001 @BKG-INV-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS))
    );
    const other = await createCustomerWithPhone(api, made);
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const refused = await sendBookingCreate(
      api,
      other.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );

    expect(refused.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  });
}

for (const row of TOUCHING) {
  test(`B-14 AC-4: a stay that ${row.name} is accepted @BKG-INV-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS))
    );
    const other = await createCustomerWithPhone(api, made);
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, 2);

    const response = await sendBookingCreate(
      api,
      other.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(await readBookingBody(response)).toMatchObject({ status: 'REQUESTED', ...stay });
  });
}

test('B-14 AC-4: the same stay of another room of the hotel is accepted @BKG-INV-001', async ({
  api,
  admin,
  made,
  customer,
  stayRoom,
}) => {
  const stay = buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS);
  await createBooking(api, customer.accessToken, buildBookingBody(stayRoom.room.id, stay));
  const other = await createCustomerWithPhone(api, made);
  const another = await createBookableRoom(admin, made);

  const response = await sendBookingCreate(
    api,
    other.accessToken,
    buildBookingBody(another.room.id, stay)
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await readBookingBody(response)).toMatchObject({
    status: 'REQUESTED',
    room: { id: another.room.id },
  });
});

for (const status of BLOCKING) {
  test(`B-14 AC-4: a ${status} booking of the room blocks its stay @BKG-INV-001 @BKG-LC-001`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS);
    const stored = await createStoredBooking(api, {
      ...stay,
      roomId: stayRoom.room.id,
      customerId: customer.user.id,
      guests: 1,
      status,
    });
    expect(stored.status).toBe(status);

    const refused = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );

    expect(refused.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  });
}

test('B-14 AC-4: a stay in progress now blocks its room @BKG-INV-001 @BKG-LC-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const running = buildHotelStay(stayRoom.hotel, -1, 3);
  const stored = await createStoredBooking(api, {
    ...running,
    roomId: stayRoom.room.id,
    customerId: customer.user.id,
    guests: 1,
    status: StoredStatus.Confirmed,
  });
  expect(stored.status).toBe('IN_PROGRESS');
  const overlapping = buildHotelStay(stayRoom.hotel, 0, 1);

  const refused = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, overlapping)
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
});

for (const row of RELEASING) {
  test(`B-14 AC-4: a ${row.status} booking does not block its stay @BKG-INV-001 @BKG-LC-001`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS);
    await createStoredBooking(api, {
      ...stay,
      roomId: stayRoom.room.id,
      customerId: customer.user.id,
      guests: 1,
      status: row.status,
      ...(row.rejectionReason ? { rejectionReason: row.rejectionReason } : {}),
    });

    const response = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(await readBookingBody(response)).toMatchObject({ status: 'REQUESTED', ...stay });
  });
}

test('B-14 AC-4: of two concurrent requests for one free stay exactly one is accepted @BKG-INV-001', async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const body = buildBookingBody(
    stayRoom.room.id,
    buildHotelStay(stayRoom.hotel, FIRST_DAY, FIRST_NIGHTS)
  );

  const responses = await Promise.all([
    sendBookingCreate(api, customer.accessToken, body),
    sendBookingCreate(api, other.accessToken, body),
  ]);

  expect(responses.map(response => response.status())).toContain(HttpStatus.Created);
  await expectOneCreatedRestRefused(responses);
});

test('B-14 AC-4: of several concurrent requests for overlapping stays exactly one is accepted @BKG-INV-001', async ({
  api,
  made,
  stayRoom,
}) => {
  const first = buildHotelStay(stayRoom.hotel, FIRST_DAY, 1);
  const customers = await Promise.all(
    Array.from({ length: RACING_CUSTOMERS }, () => createCustomerWithPhone(api, made))
  );
  // Every stay ends on one day, so every pair overlaps there.
  const requests = customers.map((racer, index) =>
    sendBookingCreate(
      api,
      racer.accessToken,
      buildBookingBody(stayRoom.room.id, {
        checkIn: addDays(first.checkIn, -index),
        checkOut: addDays(first.checkOut, 0),
      })
    )
  );

  const responses = await Promise.all(requests);

  expect(responses.map(response => response.status())).toContain(HttpStatus.Created);
  await expectOneCreatedRestRefused(responses);
});

test('B-14 AC-4: concurrent requests for touching stays of one room are both accepted @BKG-INV-001', async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const other = await createCustomerWithPhone(api, made);
  const first = buildHotelStay(stayRoom.hotel, FIRST_DAY, 2);
  const second = buildHotelStay(stayRoom.hotel, FIRST_DAY + 2, 2);

  const responses = await Promise.all([
    sendBookingCreate(api, customer.accessToken, buildBookingBody(stayRoom.room.id, first)),
    sendBookingCreate(api, other.accessToken, buildBookingBody(stayRoom.room.id, second)),
  ]);

  expect(responses.map(response => response.status())).toEqual([
    HttpStatus.Created,
    HttpStatus.Created,
  ]);
  const [firstBooking, secondBooking] = await Promise.all(responses.map(readBookingBody));
  expect(firstBooking).toMatchObject({ ...first });
  expect(secondBooking).toMatchObject({ ...second });
});
