import { addDays, buildStay, readTodayIn } from '../support/dates.ts';
import { expectCapacityProblem } from '../support/booking-change.ts';
import { buildHotelStay, DEFAULT_NIGHTS, EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import {
  buildDeskCreateBody,
  buildVisitor,
  expectStayRefused,
  expectStayStillFree,
  sendDeskCreate,
  sendGuestBooking,
  sendVisitorBooking,
} from '../support/desk-create.ts';
import { createFrontDesk } from '../support/desk.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  ACCEPTED_ROWS,
  BAD_GUESTS,
  BAD_STAYS,
  MISSING_FIELDS,
  ROOM_CAPACITY,
} from '../support/stay-rules.ts';

const FAR_DAY = 30;

for (const row of ACCEPTED_ROWS)
  test(`B-21 AC-4: ${row.name} is accepted @${row.rule}`, async ({ api, frontDesk }) => {
    const stay = buildHotelStay(frontDesk.hotel, row.fromToday, row.nights);

    const response = await sendGuestBooking(api, frontDesk, { stay, guests: row.guests });

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(await response.json()).toMatchObject({
      ...stay,
      nights: row.nights,
      guests: row.guests,
    });
  });

for (const row of BAD_GUESTS)
  test(`B-21 AC-4: guests ${row.name} are 422 at guests @BKG-INV-002`, async ({
    api,
    frontDesk,
  }) => {
    const stay = buildHotelStay(frontDesk.hotel, FAR_DAY, DEFAULT_NIGHTS);

    const refused = await sendGuestBooking(api, frontDesk, { stay, guests: row.guests });

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain('guests');
    await expectStayStillFree(api, frontDesk, stay);
  });

test('B-21 AC-4: guests above the capacity name rule BKG-INV-002 and the capacity in the message @BKG-INV-002', async ({
  api,
  frontDesk,
}) => {
  expect(frontDesk.room.capacity).toBe(ROOM_CAPACITY);

  const refused = await sendGuestBooking(api, frontDesk, {
    stay: buildHotelStay(frontDesk.hotel, FAR_DAY, DEFAULT_NIGHTS),
    guests: ROOM_CAPACITY + 1,
  });

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  await expectCapacityProblem(refused, ROOM_CAPACITY);
});

for (const row of BAD_STAYS)
  test(`B-21 AC-4: ${row.name} is 422 at ${row.field} naming BKG-INV-003 @BKG-INV-003`, async ({
    api,
    frontDesk,
  }) => {
    const stay = buildHotelStay(frontDesk.hotel, row.fromToday, row.nights);

    const refused = await sendVisitorBooking(api, frontDesk, stay);

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    await expectStayRefused(refused, row.field);
  });

for (const field of MISSING_FIELDS)
  test(`B-21 AC-4: a desk booking without ${field} is 422 at ${field}`, async ({
    api,
    frontDesk,
  }) => {
    const stay = buildHotelStay(frontDesk.hotel, FAR_DAY, DEFAULT_NIGHTS);
    const body: Record<string, unknown> = {
      ...buildDeskCreateBody(frontDesk.room.id, stay, { visitor: buildVisitor() }),
    };
    delete body[field];

    const refused = await sendDeskCreate(api, frontDesk.token, body);

    expect(refused.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(refused))).toContain(field);
  });

test('B-21 AC-4: the own today of a hotel ahead of UTC is accepted @BKG-INV-004', async ({
  api,
  admin,
  made,
}) => {
  const ahead = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
  const stay = buildStay({ timeZone: EASTERN_ZONE, fromToday: 0, nights: 1 });

  const response = await sendVisitorBooking(api, ahead, stay);

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { checkIn: string }).checkIn).toBe(readTodayIn(EASTERN_ZONE));
});

test('B-21 AC-4: the day before the own today of a hotel ahead of UTC is refused @BKG-INV-004', async ({
  api,
  admin,
  made,
}) => {
  const ahead = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
  const stay = buildStay({ timeZone: EASTERN_ZONE, fromToday: -1, nights: 1 });

  const refused = await sendVisitorBooking(api, ahead, stay);

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(refused))).toContain('checkIn');
});

test('B-21 AC-4: the own today of a hotel behind UTC is accepted, not refused as a past day @BKG-INV-004', async ({
  api,
  admin,
  made,
}) => {
  const behind = await createFrontDesk(admin, made, { timeZone: WESTERN_ZONE });
  const today = readTodayIn(WESTERN_ZONE);

  const response = await sendVisitorBooking(api, behind, {
    checkIn: today,
    checkOut: addDays(today, 1),
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(((await response.json()) as { checkIn: string }).checkIn).toBe(today);
});
