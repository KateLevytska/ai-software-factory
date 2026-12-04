import { mergeTests } from '@playwright/test';
import {
  BookingTab,
  createZonedStay,
  buildIdsByTab,
  expectIdsByTab,
  readBookingListBody,
  sendBookingList,
  type ZonedStay,
} from '../support/booking-list.ts';
import { HttpStatus } from '../support/http.ts';
import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { buildInstantAfterSeconds, buildLocalInstant, readNowInstant } from '../support/dates.ts';
import { test as bookings } from '../support/fixtures/bookings.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import { expect } from '../support/fixtures.ts';
import { StoredStatus } from '../support/free-rooms.ts';

const test = mergeTests(bookings, clockFixture);

const FROM_TODAY = 1;
const CLOCK_STAY_NIGHTS = 1;
const SECONDS_IN_A_MINUTE = 60;
const START_OF_DAY = '00:00:00';

/** Zones without daylight saving, one far ahead of UTC and one far behind: the hotel's clock is not the server's. */
const ZONE_ROWS = [
  { zone: EASTERN_ZONE, offset: '+14:00' },
  { zone: WESTERN_ZONE, offset: '-11:00' },
];
const EASTERN_OFFSET = ZONE_ROWS[0]!.offset;

function buildCheckInInstant(stay: ZonedStay, offset: string): string {
  return buildLocalInstant(stay.checkIn, `${stay.checkInTime}:00`, offset);
}

function buildCheckOutInstant(stay: ZonedStay, offset: string): string {
  return buildLocalInstant(stay.checkOut, START_OF_DAY, offset);
}

/** The moments of a stay's life by the hotel's clock and what the customer then sees. */
const MOMENT_ROWS = [
  {
    name: 'a minute before the check-in time on the check-in date',
    buildInstant: (stay: ZonedStay, offset: string) =>
      buildInstantAfterSeconds(buildCheckInInstant(stay, offset), -SECONDS_IN_A_MINUTE),
    tab: BookingTab.Upcoming,
    shown: 'CONFIRMED',
  },
  {
    name: 'at the check-in time on the check-in date',
    buildInstant: buildCheckInInstant,
    tab: BookingTab.Upcoming,
    shown: 'IN_PROGRESS',
  },
  {
    name: 'a second before the start of the check-out date',
    buildInstant: (stay: ZonedStay, offset: string) =>
      buildInstantAfterSeconds(buildCheckOutInstant(stay, offset), -1),
    tab: BookingTab.Upcoming,
    shown: 'IN_PROGRESS',
  },
  {
    name: 'at the start of the check-out date',
    buildInstant: buildCheckOutInstant,
    tab: BookingTab.Past,
    shown: 'COMPLETED',
  },
];

function describeItems(items: { id: string; status: string }[]): { id: string; status: string }[] {
  return items.map(item => ({ id: item.id, status: item.status }));
}

for (const zoneRow of ZONE_ROWS) {
  for (const row of MOMENT_ROWS) {
    test(`B-15 AC-3: with the clock ${row.name} of a hotel in ${zoneRow.zone} a CONFIRMED booking is ${row.shown} in the ${row.tab} tab @BKG-INV-004 @BKG-LC-001`, async ({
      api,
      admin,
      made,
      customer,
      clock,
    }) => {
      const stay = await createZonedStay(admin, made, {
        customerId: customer.user.id,
        timeZone: zoneRow.zone,
        status: StoredStatus.Confirmed,
        fromToday: FROM_TODAY,
        nights: CLOCK_STAY_NIGHTS,
      });
      await clock.setNow(row.buildInstant(stay, zoneRow.offset));

      const response = await sendBookingList(api, customer.accessToken, { tab: row.tab });

      expect(response.status()).toBe(HttpStatus.Ok);
      const items = (await readBookingListBody(response)).items;
      expect(describeItems(items)).toEqual([{ id: stay.id, status: row.shown }]);
      expect(await expectIdsByTab(api, customer.accessToken)).toEqual(
        buildIdsByTab(row.tab, [stay.id])
      );
    });
  }
}

test('B-15 AC-3: a COMPLETED booking is CONFIRMED again when the clock is set back, and reading stored nothing @BKG-LC-001', async ({
  api,
  admin,
  made,
  customer,
  clock,
}) => {
  const stay = await createZonedStay(admin, made, {
    customerId: customer.user.id,
    timeZone: EASTERN_ZONE,
    status: StoredStatus.Confirmed,
    fromToday: FROM_TODAY,
    nights: CLOCK_STAY_NIGHTS,
  });
  await clock.setNow(buildCheckOutInstant(stay, EASTERN_OFFSET));
  const whileOver = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Past });
  expect(whileOver.status()).toBe(HttpStatus.Ok);
  expect(describeItems((await readBookingListBody(whileOver)).items)).toEqual([
    { id: stay.id, status: 'COMPLETED' },
  ]);

  await clock.setNow(readNowInstant());

  const setBack = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Upcoming });
  expect(setBack.status()).toBe(HttpStatus.Ok);
  expect(describeItems((await readBookingListBody(setBack)).items)).toEqual([
    { id: stay.id, status: 'CONFIRMED' },
  ]);
  expect(await expectIdsByTab(api, customer.accessToken)).toEqual(
    buildIdsByTab(BookingTab.Upcoming, [stay.id])
  );
});

test('B-15 AC-4: a REQUESTED booking stays REQUESTED in upcoming after its check-in date, as the clock passes it @BKG-LC-001', async ({
  api,
  admin,
  made,
  customer,
  clock,
}) => {
  const stay = await createZonedStay(admin, made, {
    customerId: customer.user.id,
    timeZone: EASTERN_ZONE,
    status: StoredStatus.Requested,
    fromToday: FROM_TODAY,
    nights: CLOCK_STAY_NIGHTS,
  });
  await clock.setNow(buildCheckInInstant(stay, EASTERN_OFFSET));

  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Upcoming });

  expect(response.status()).toBe(HttpStatus.Ok);
  const items = (await readBookingListBody(response)).items;
  expect(describeItems(items)).toEqual([{ id: stay.id, status: 'REQUESTED' }]);
});

test('B-15 AC-4: a REQUESTED booking nobody answered is past and still REQUESTED from its check-out date @BKG-LC-001', async ({
  api,
  admin,
  made,
  customer,
  clock,
}) => {
  const stay = await createZonedStay(admin, made, {
    customerId: customer.user.id,
    timeZone: EASTERN_ZONE,
    status: StoredStatus.Requested,
    fromToday: FROM_TODAY,
    nights: CLOCK_STAY_NIGHTS,
  });
  await clock.setNow(buildCheckOutInstant(stay, EASTERN_OFFSET));

  const response = await sendBookingList(api, customer.accessToken, { tab: BookingTab.Past });

  expect(response.status()).toBe(HttpStatus.Ok);
  const items = (await readBookingListBody(response)).items;
  expect(describeItems(items)).toEqual([{ id: stay.id, status: 'REQUESTED' }]);
});
