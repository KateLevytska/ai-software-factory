import { createBookableRoom } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/rooms.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildReportPeriod,
  createDayStay,
  MADE_LONG_AGO_DAYS,
  readHotelRow,
  readHotelsReport,
  sendHotelsReport,
  type DayStay,
} from '../support/reports.ts';

const NIGHT_PRICE = 100;

interface PeriodRow {
  name: string;
  stays: DayStay[];
  period: [number, number];
  nights: number;
}

// Days are counted from today in the hotel's zone; the period includes both of its days and a night belongs to the day it starts on.
const COUNTED_ROWS: PeriodRow[] = [
  {
    name: 'a stay inside the period counts all its nights and its whole price, though it was made today',
    stays: [{ fromToday: -8, nights: 3 }],
    period: [-10, -3],
    nights: 3,
  },
  {
    name: 'a stay that crosses the period end counts only its nights inside',
    stays: [{ fromToday: -8, nights: 5 }],
    period: [-10, -6],
    nights: 3,
  },
  {
    name: 'a stay that crosses the period start counts only its nights inside',
    stays: [{ fromToday: -12, nights: 4 }],
    period: [-10, -6],
    nights: 2,
  },
  {
    name: 'a stay in progress counts its nights up to today, the night that starts today included',
    stays: [{ fromToday: -1, nights: 3 }],
    period: [-3, 0],
    nights: 2,
  },
  {
    name: 'the nights of several bookings are summed',
    stays: [
      { fromToday: -8, nights: 3 },
      { fromToday: -5, nights: 3 },
    ],
    period: [-10, -4],
    nights: 5,
  },
  {
    name: 'a booking made long before the period counts for its nights inside it',
    stays: [{ fromToday: -8, nights: 3, createdDaysAgo: MADE_LONG_AGO_DAYS }],
    period: [-10, -3],
    nights: 3,
  },
  {
    name: 'a stay entirely after the period counts nothing',
    stays: [{ fromToday: -3, nights: 2 }],
    period: [-10, -5],
    nights: 0,
  },
];

for (const row of COUNTED_ROWS) {
  test(`B-26 AC-3: ${row.name} @BKG-RPT-001 @BKG-LC-001`, async ({ api, admin, made }) => {
    const bookable = await createBookableRoom(admin, made, {
      room: { pricePerNight: NIGHT_PRICE },
    });
    for (const stay of row.stays) await createDayStay(api, bookable, stay);

    const response = await sendHotelsReport(admin, {
      ...buildReportPeriod(bookable.hotel.timeZone, ...row.period),
      hotelId: bookable.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const hotelRow = readHotelRow(await readHotelsReport(response), bookable.hotel.id);
    expect(hotelRow.nights).toBe(row.nights);
    expect(hotelRow.revenue).toEqual({
      amount: row.nights * NIGHT_PRICE,
      currency: PRODUCT_CONFIG.identity.currency,
    });
  });
}

const NOT_COUNTED_STATES = [
  StoredStatus.Requested,
  StoredStatus.NeedsCall,
  StoredStatus.Rejected,
  StoredStatus.Cancelled,
];

for (const status of NOT_COUNTED_STATES) {
  test(`B-26 AC-3: a ${status} booking counts no nights and no revenue @BKG-RPT-001 @BKG-LC-001`, async ({
    api,
    admin,
    made,
  }) => {
    const bookable = await createBookableRoom(admin, made, {
      room: { pricePerNight: NIGHT_PRICE },
    });
    await createDayStay(api, bookable, { fromToday: -8, nights: 3, status });

    const response = await sendHotelsReport(admin, {
      ...buildReportPeriod(bookable.hotel.timeZone, -10, -3),
      hotelId: bookable.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(readHotelRow(await readHotelsReport(response), bookable.hotel.id)).toMatchObject({
      nights: 0,
      revenue: { amount: 0, currency: PRODUCT_CONFIG.identity.currency },
    });
  });
}

test('B-26 AC-3: the revenue of a stay that crosses the period end is the share of its price for the nights inside @BKG-RPT-001', async ({
  api,
  admin,
  made,
}) => {
  const bookable = await createBookableRoom(admin, made, { room: { pricePerNight: NIGHT_PRICE } });
  await createDayStay(api, bookable, { fromToday: -8, nights: 4 });

  const response = await sendHotelsReport(admin, {
    ...buildReportPeriod(bookable.hotel.timeZone, -10, -7),
    hotelId: bookable.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(readHotelRow(await readHotelsReport(response), bookable.hotel.id)).toMatchObject({
    nights: 2,
    revenue: { amount: 2 * NIGHT_PRICE },
  });
});
