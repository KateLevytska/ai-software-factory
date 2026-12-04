import { mergeTests } from '@playwright/test';
import { addDays, buildLocalInstant, buildStay, readTodayIn } from '../support/dates.ts';
import { test as withClock } from '../support/fixtures/clock.ts';
import { test as withRooms } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  listOfferIds,
  fetchFreeRooms,
  sendFreeRooms,
  type SearchQuery,
} from '../support/free-rooms.ts';
import { createOwnedHotel, createRoom } from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

const test = mergeTests(withRooms, withClock);

const STAY = PRODUCT_CONFIG.domain.stay;
const NEAR_DAYS = 10;
const NIGHTS = 2;
// Hotel zones without daylight saving, a day apart from UTC in opposite directions.
const WEST_ZONE = { name: 'Pacific/Honolulu', offset: '-10:00' };
const EAST_ZONE = { name: 'Pacific/Kiritimati', offset: '+14:00' };
const JUST_BEFORE_MIDNIGHT = '23:30:00';
const JUST_AFTER_MIDNIGHT = '00:30:00';

type Query = Record<string, string | number>;

interface RejectedRow {
  why: string;
  field: string;
  build: (zone: string) => Query;
}

interface AcceptedRow {
  why: string;
  build: (zone: string) => SearchQuery;
}

function buildQuery(zone: string, fromToday: number, nights: number): Query & SearchQuery {
  return { ...buildStay({ fromToday, nights, timeZone: zone }), guests: 1 };
}

/** Stays the period rule refuses: 422 with the rule BKG-INV-003 at the named field. */
const REJECTED_STAYS: RejectedRow[] = [
  {
    why: 'a check-in before today',
    field: 'checkIn',
    build: zone => buildQuery(zone, -1, NIGHTS),
  },
  {
    why: 'a check-in a day beyond the booking window',
    field: 'checkIn',
    build: zone => buildQuery(zone, STAY.windowDays + 1, NIGHTS),
  },
  {
    why: 'a check-out on the check-in date',
    field: 'checkOut',
    build: zone => buildQuery(zone, NEAR_DAYS, 0),
  },
  {
    why: 'a check-out before the check-in',
    field: 'checkOut',
    build: zone => buildQuery(zone, NEAR_DAYS, -1),
  },
  {
    why: 'a stay of more nights than the maximum',
    field: 'checkOut',
    build: zone => buildQuery(zone, NEAR_DAYS, STAY.maxNights + 1),
  },
];

/** Parameters the schema refuses: 422 at the named field. */
const REJECTED_PARAMETERS: RejectedRow[] = [
  {
    why: 'guests below the minimum',
    field: 'guests',
    build: zone => ({ ...buildQuery(zone, NEAR_DAYS, NIGHTS), guests: STAY.guestsMin - 1 }),
  },
  {
    why: 'guests above the maximum',
    field: 'guests',
    build: zone => ({ ...buildQuery(zone, NEAR_DAYS, NIGHTS), guests: STAY.guestsMax + 1 }),
  },
  {
    why: 'an unknown parameter',
    field: 'foo',
    build: zone => ({ ...buildQuery(zone, NEAR_DAYS, NIGHTS), foo: 'bar' }),
  },
];

/** Stays at the edge of the period rule that are still accepted. */
const ACCEPTED_STAYS: AcceptedRow[] = [
  { why: 'a check-in today', build: zone => buildQuery(zone, 0, NIGHTS) },
  {
    why: 'a check-in on the last day of the window',
    build: zone => buildQuery(zone, STAY.windowDays, 1),
  },
  {
    why: 'a stay of the maximum nights',
    build: zone => buildQuery(zone, NEAR_DAYS, STAY.maxNights),
  },
];

const ACCEPTED_GUESTS: AcceptedRow[] = [
  {
    why: 'the minimum guests',
    build: zone => ({ ...buildQuery(zone, NEAR_DAYS, NIGHTS), guests: STAY.guestsMin }),
  },
  {
    why: 'the maximum guests',
    build: zone => ({ ...buildQuery(zone, NEAR_DAYS, NIGHTS), guests: STAY.guestsMax }),
  },
];

for (const row of REJECTED_STAYS) {
  test(`B-11 AC-5: ${row.why} is 422 naming ${row.field} @BKG-INV-003`, async ({ api, hotel }) => {
    const response = await sendFreeRooms(api, hotel.id, row.build(hotel.timeZone));

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    const problem = await readProblem(response);
    expect(listProblemFields(problem)).toEqual([row.field]);
    expect(problem.rule).toBe(RuleId.BkgInv003);
  });
}

for (const row of REJECTED_PARAMETERS) {
  test(`B-11 AC-5: ${row.why} is 422 naming ${row.field}`, async ({ api, hotel }) => {
    const response = await sendFreeRooms(api, hotel.id, row.build(hotel.timeZone));

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual([row.field]);
  });
}

for (const row of ACCEPTED_STAYS) {
  test(`B-11 AC-5: ${row.why} is accepted @BKG-INV-003`, async ({ api, hotel }) => {
    const { response, offers } = await fetchFreeRooms(api, hotel.id, row.build(hotel.timeZone));

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(offers.items).toEqual([]);
  });
}

for (const row of ACCEPTED_GUESTS) {
  test(`B-11 AC-5: ${row.why} is accepted`, async ({ api, hotel }) => {
    const { response, offers } = await fetchFreeRooms(api, hotel.id, row.build(hotel.timeZone));

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(offers.items).toEqual([]);
  });
}

test('B-11 AC-5: just before midnight in the hotel zone that day is still accepted as the check-in @BKG-INV-004', async ({
  api,
  admin,
  made,
  clock,
}) => {
  const hotel = await createOwnedHotel(admin, made, { timeZone: WEST_ZONE.name });
  const room = await createRoom(admin, hotel.id);
  const today = readTodayIn(WEST_ZONE.name);
  await clock.setNow(buildLocalInstant(today, JUST_BEFORE_MIDNIGHT, WEST_ZONE.offset));

  const { response, offers } = await fetchFreeRooms(api, hotel.id, {
    checkIn: today,
    checkOut: addDays(today, 1),
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(listOfferIds(offers)).toEqual([room.id]);
});

test('B-11 AC-5: just before midnight in the hotel zone the day before is already past @BKG-INV-004', async ({
  api,
  admin,
  made,
  clock,
}) => {
  const hotel = await createOwnedHotel(admin, made, { timeZone: WEST_ZONE.name });
  const today = readTodayIn(WEST_ZONE.name);
  await clock.setNow(buildLocalInstant(today, JUST_BEFORE_MIDNIGHT, WEST_ZONE.offset));

  const response = await sendFreeRooms(api, hotel.id, {
    checkIn: addDays(today, -1),
    checkOut: today,
    guests: 1,
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['checkIn']);
});

test('B-11 AC-5: just after midnight in the hotel zone yesterday is past even where UTC still has it @BKG-INV-004', async ({
  api,
  admin,
  made,
  clock,
}) => {
  const hotel = await createOwnedHotel(admin, made, { timeZone: EAST_ZONE.name });
  const yesterday = readTodayIn(EAST_ZONE.name);
  const today = addDays(yesterday, 1);
  await clock.setNow(buildLocalInstant(today, JUST_AFTER_MIDNIGHT, EAST_ZONE.offset));

  const response = await sendFreeRooms(api, hotel.id, {
    checkIn: yesterday,
    checkOut: today,
    guests: 1,
  });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toEqual(['checkIn']);
});
