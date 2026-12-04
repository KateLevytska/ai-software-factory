import {
  buildDeskPeriod,
  createCustomerStay,
  createStaysOnDays,
  expectDeskIds,
  fetchDeskList,
  sendDeskList,
  type FrontDesk,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const FAR_PAST_DAY = -400;
const FAR_FUTURE_DAY = 300;

/**
 * A period of the filter (days from today, both inclusive) and a stay; the stay is listed when
 * checkIn <= to and checkOut > from.
 */
const PERIOD_ROWS = [
  { name: 'ends the day the period starts', period: [10, 15], start: 5, nights: 5, listed: false },
  {
    name: 'ends the day after the period starts',
    period: [10, 15],
    start: 5,
    nights: 6,
    listed: true,
  },
  { name: 'starts the day the period ends', period: [10, 15], start: 15, nights: 1, listed: true },
  {
    name: 'starts the day after the period ends',
    period: [10, 15],
    start: 16,
    nights: 1,
    listed: false,
  },
  { name: 'lies inside the period', period: [10, 15], start: 12, nights: 1, listed: true },
  { name: 'spans the whole period', period: [10, 15], start: 5, nights: 20, listed: true },
  {
    name: 'covers the one day of a one-day period',
    period: [12, 12],
    start: 12,
    nights: 1,
    listed: true,
  },
  {
    name: 'ends the day a one-day period begins',
    period: [12, 12],
    start: 11,
    nights: 1,
    listed: false,
  },
];

/** What is wrong with the period: only one date, a period that ends before it starts, or a date that is none. */
const REFUSED_PERIODS = [
  {
    name: 'only from',
    buildQuery: (desk: FrontDesk) => ({ from: buildDeskPeriod(desk, 10, 15).from }),
    field: 'to',
  },
  {
    name: 'only to',
    buildQuery: (desk: FrontDesk) => ({ to: buildDeskPeriod(desk, 10, 15).to }),
    field: 'from',
  },
  {
    name: 'a period that ends before it starts',
    buildQuery: (desk: FrontDesk) => buildDeskPeriod(desk, 10, 9),
    field: 'to',
  },
  {
    name: 'a from that is not a date',
    buildQuery: (desk: FrontDesk) => ({ from: 'next week', to: buildDeskPeriod(desk, 10, 15).to }),
    field: 'from',
  },
];

test('B-18 AC-2: without a period every booking is listed, however far its stay is @BKG-DESK-001', async ({
  api,
  customer,
  frontDesk,
}) => {
  const ids = await createStaysOnDays(api, frontDesk, {
    customerId: customer.user.id,
    days: [FAR_FUTURE_DAY, FAR_PAST_DAY],
  });

  const listed = await fetchDeskList(api, frontDesk.token);

  expect(listed.response.status()).toBe(HttpStatus.Ok);
  expect(listed.ids).toEqual(ids);
});

for (const row of PERIOD_ROWS)
  test(`B-18 AC-2: with a period [${row.period.join(', ')}] a stay that ${row.name} is ${row.listed ? '' : 'not '}listed @BKG-DESK-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const id = await createCustomerStay(api, frontDesk, {
      customerId: customer.user.id,
      status: StoredStatus.Confirmed,
      fromToday: row.start,
      nights: row.nights,
    });
    expect(await expectDeskIds(api, frontDesk.token)).toEqual([id]);

    const period = buildDeskPeriod(frontDesk, row.period[0]!, row.period[1]!);

    const listed = await fetchDeskList(api, frontDesk.token, period);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual(row.listed ? [id] : []);
  });

for (const row of REFUSED_PERIODS)
  test(`B-18 AC-2: ${row.name} is answered 422 naming ${row.field}`, async ({ api, frontDesk }) => {
    const response = await sendDeskList(api, frontDesk.token, row.buildQuery(frontDesk));

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual([row.field]);
  });
