import { buildHotelStay, expectOneCreatedRestRefused } from '../support/bookings.ts';
import {
  createFirstStay,
  createDeskBooking,
  buildDeskCreateBody,
  buildVisitor,
  sendVisitorBooking,
} from '../support/desk-create.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';
import { FIRST_DAY, FIRST_NIGHTS, OVERLAPS, TOUCHING } from '../support/stay-rules.ts';

test.describe.configure({ timeout: 30_000 });

const RACING_REQUESTS = 5;
const TOUCHING_NIGHTS = 2;

for (const row of OVERLAPS)
  test(`B-21 AC-4: a stay overlapping a booking ${row.name} is 409 naming BKG-INV-001 @BKG-INV-001`, async ({
    api,
    made,
    frontDesk,
  }) => {
    await createFirstStay(api, made, frontDesk);

    const refused = await sendVisitorBooking(
      api,
      frontDesk,
      buildHotelStay(frontDesk.hotel, row.fromToday, row.nights)
    );

    expect(refused.status()).toBe(HttpStatus.Conflict);
    expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
  });

for (const row of TOUCHING)
  test(`B-21 AC-4: a stay that ${row.name} is accepted @BKG-INV-001`, async ({
    api,
    made,
    frontDesk,
  }) => {
    await createFirstStay(api, made, frontDesk);
    const stay = buildHotelStay(frontDesk.hotel, row.fromToday, TOUCHING_NIGHTS);

    const response = await sendVisitorBooking(api, frontDesk, stay);

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(await response.json()).toMatchObject({ ...stay, status: 'CONFIRMED' });
  });

test('B-21 AC-4: a stay overlapping a booking the desk made itself is 409 naming BKG-INV-001 @BKG-INV-001', async ({
  api,
  frontDesk,
}) => {
  await createDeskBooking(
    api,
    frontDesk.token,
    buildDeskCreateBody(
      frontDesk.room.id,
      buildHotelStay(frontDesk.hotel, FIRST_DAY, FIRST_NIGHTS),
      { visitor: buildVisitor() }
    )
  );

  const refused = await sendVisitorBooking(
    api,
    frontDesk,
    buildHotelStay(frontDesk.hotel, FIRST_DAY + 1, 1)
  );

  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);
});

test(`B-21 AC-4: ${RACING_REQUESTS} concurrent requests for the same free stay: exactly one is 201, the others 409 naming BKG-INV-001 @BKG-INV-001`, async ({
  api,
  frontDesk,
}) => {
  const stay = buildHotelStay(frontDesk.hotel, FIRST_DAY, FIRST_NIGHTS);

  const responses = await Promise.all(
    Array.from({ length: RACING_REQUESTS }, () => sendVisitorBooking(api, frontDesk, stay))
  );

  expect(responses.map(response => response.status())).toContain(HttpStatus.Created);
  await expectOneCreatedRestRefused(responses);
});

test('B-21 AC-4: concurrent requests for touching stays are all accepted, each with its own days @BKG-INV-001', async ({
  api,
  frontDesk,
}) => {
  const stays = [FIRST_DAY, FIRST_DAY + 2, FIRST_DAY + 4].map(fromToday =>
    buildHotelStay(frontDesk.hotel, fromToday, TOUCHING_NIGHTS)
  );

  const responses = await Promise.all(stays.map(stay => sendVisitorBooking(api, frontDesk, stay)));

  expect(responses.map(response => response.status())).toEqual(stays.map(() => HttpStatus.Created));
  const bodies = (await Promise.all(responses.map(response => response.json()))) as {
    checkIn: string;
    checkOut: string;
  }[];
  expect(bodies.map(body => body.checkIn)).toEqual(stays.map(stay => stay.checkIn));
});

test('B-21 AC-4: a refused overlapping request leaves the free days of the room free @BKG-INV-001', async ({
  api,
  frontDesk,
}) => {
  await createDeskBooking(
    api,
    frontDesk.token,
    buildDeskCreateBody(frontDesk.room.id, buildHotelStay(frontDesk.hotel, FIRST_DAY, 2), {
      visitor: buildVisitor(),
    })
  );
  const refused = await sendVisitorBooking(
    api,
    frontDesk,
    buildHotelStay(frontDesk.hotel, FIRST_DAY + 1, 3)
  );
  expect(refused.status()).toBe(HttpStatus.Conflict);
  expect((await readProblem(refused)).rule).toBe(RuleId.BkgInv001);

  // The nights after the first booking are still free: the refused stay stored nothing.
  const retried = await sendVisitorBooking(
    api,
    frontDesk,
    buildHotelStay(frontDesk.hotel, FIRST_DAY + 2, 3)
  );

  expect(retried.status(), await retried.text()).toBe(HttpStatus.Created);
});
