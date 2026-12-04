import { generateUnknownId } from '../support/accounts.ts';
import { buildMalformedDates, buildStay, readTodayIn, addDays } from '../support/dates.ts';
import {
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  DEFAULT_NIGHTS,
  EASTERN_ZONE,
  readBookingBody,
  sendBookingCreate,
  WESTERN_ZONE,
} from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';
import {
  ACCEPTED_ROWS,
  BAD_GUESTS,
  BAD_STAYS,
  MISSING_FIELDS,
  ROOM_CAPACITY,
} from '../support/stay-rules.ts';

for (const row of ACCEPTED_ROWS) {
  test(`B-14 AC-5: ${row.name} is accepted @${row.rule}`, async ({ api, customer, stayRoom }) => {
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const response = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay, { guests: row.guests })
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(await readBookingBody(response)).toMatchObject({
      ...stay,
      nights: row.nights,
      guests: row.guests,
    });
  });
}

for (const row of BAD_GUESTS) {
  test(`B-14 AC-5: guests ${row.name} are 422 at guests @BKG-INV-002`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS);

    const refused = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay, { guests: row.guests })
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain('guests');
    // Nothing was stored: the same stay with a fitting party is not a conflict.
    const retried = await createBooking(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );
    expect(retried.status).toBe('REQUESTED');
  });
}

test('B-14 AC-5: guests above the capacity name the capacity in the message and rule BKG-INV-002 @BKG-INV-002', async ({
  api,
  customer,
  stayRoom,
}) => {
  expect(stayRoom.room.capacity).toBe(ROOM_CAPACITY);

  const refused = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS), {
      guests: ROOM_CAPACITY + 1,
    })
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(refused);
  expect(problem.rule).toBe(RuleId.BkgInv002);
  const message = (problem.errors ?? []).find(error => error.field === 'guests')?.message ?? '';
  expect(message).toMatch(new RegExp(`\\b${ROOM_CAPACITY}\\b`));
});

for (const row of BAD_STAYS) {
  test(`B-14 AC-5: ${row.name} is 422 at ${row.field} naming BKG-INV-003 @BKG-INV-003`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const stay = buildHotelStay(stayRoom.hotel, row.fromToday, row.nights);

    const refused = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, stay)
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    const problem = await readProblem(refused);
    expect(problem.rule).toBe(RuleId.BkgInv003);
    expect(listProblemFields(problem)).toContain(row.field);
  });
}

test('B-14 AC-5: the own today of a hotel ahead of UTC is accepted @BKG-INV-004', async ({
  api,
  admin,
  made,
  customer,
}) => {
  const ahead = await createBookableRoom(admin, made, { hotel: { timeZone: EASTERN_ZONE } });
  const today = readTodayIn(EASTERN_ZONE);

  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(ahead.room.id, { checkIn: today, checkOut: addDays(today, 1) })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect((await readBookingBody(response)).checkIn).toBe(today);
});

test('B-14 AC-5: the day before the own today of a hotel ahead of UTC is refused @BKG-INV-004', async ({
  api,
  admin,
  made,
  customer,
}) => {
  const ahead = await createBookableRoom(admin, made, { hotel: { timeZone: EASTERN_ZONE } });

  const refused = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(ahead.room.id, buildStay({ timeZone: EASTERN_ZONE, fromToday: -1, nights: 1 }))
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('checkIn');
});

test('B-14 AC-5: the own today of a hotel behind UTC is accepted, not refused as a past day @BKG-INV-004', async ({
  api,
  admin,
  made,
  customer,
}) => {
  const behind = await createBookableRoom(admin, made, { hotel: { timeZone: WESTERN_ZONE } });
  const stay = buildStay({ timeZone: WESTERN_ZONE, fromToday: 0, nights: 1 });

  const response = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(behind.room.id, stay)
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect((await readBookingBody(response)).checkIn).toBe(stay.checkIn);
});

test('B-14 AC-5: an unknown room is 404', async ({ api, customer, stayRoom }) => {
  const refused = await sendBookingCreate(
    api,
    customer.accessToken,
    buildBookingBody(generateUnknownId(), buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS))
  );

  expect(refused.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(refused)).status).toBe(HttpStatus.NotFound);
});

for (const field of MISSING_FIELDS) {
  test(`B-14 AC-5: a booking without ${field} is 422 at ${field}`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const body: Record<string, unknown> = {
      ...buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS)),
    };
    delete body[field];

    const refused = await sendBookingCreate(api, customer.accessToken, body);

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain(field);
  });
}

for (const [index, date] of buildMalformedDates().entries()) {
  test(`B-14 AC-5: a malformed check-in (case ${index + 1}) is 422 at checkIn`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const refused = await sendBookingCreate(
      api,
      customer.accessToken,
      buildBookingBody(stayRoom.room.id, buildHotelStay(stayRoom.hotel, 30, DEFAULT_NIGHTS), {
        checkIn: date,
      })
    );

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain('checkIn');
  });
}
