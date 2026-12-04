import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildReportPeriod,
  createDayStay,
  createDeskWork,
  MADE_LONG_AGO_DAYS,
  readHotelRow,
  readHotelsReport,
  readStaffReport,
  readStaffRow,
  sendHotelsReport,
  sendStaffReport,
  type DayStay,
} from '../support/reports.ts';

const FUTURE_STAY_DAY = 20;

test('B-26 AC-5: the staff report is empty when the receptionist did nothing, though their row of zeros is returned @BKG-RPT-001', async ({
  admin,
  frontDesk,
}) => {
  const response = await sendStaffReport(admin, {
    ...buildReportPeriod(frontDesk.hotel.timeZone, 0, 0),
    hotelId: frontDesk.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readStaffReport(response);
  expect(readStaffRow(report, frontDesk.lastName)).toMatchObject({
    confirmed: 0,
    rejected: 0,
    callsRequested: 0,
    created: 0,
  });
  expect(report.empty).toBe(true);
});

test('B-26 AC-5: the staff report of a period before the action is empty @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1 });

  const response = await sendStaffReport(admin, {
    ...buildReportPeriod(frontDesk.hotel.timeZone, -5, -3),
    hotelId: frontDesk.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readStaffReport(response);
  expect(readStaffRow(report, frontDesk.lastName).confirmed).toBe(0);
  expect(report.empty).toBe(true);
});

test('B-26 AC-5: the hotels report is empty without a booking in the period, though the hotel has its row of zeros @BKG-RPT-001', async ({
  admin,
  stayRoom,
}) => {
  const response = await sendHotelsReport(admin, {
    ...buildReportPeriod(stayRoom.hotel.timeZone, 0, 0),
    hotelId: stayRoom.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readHotelsReport(response);
  expect(readHotelRow(report, stayRoom.hotel.id)).toMatchObject({
    bookingsCreated: 0,
    nights: 0,
    revenue: { amount: 0, currency: PRODUCT_CONFIG.identity.currency },
    meanRating: null,
  });
  expect(report.empty).toBe(true);
});

interface NotEmptyRow {
  name: string;
  stay: DayStay;
  period: [number, number];
  expected: { bookingsCreated: number; nights: number };
}

const NOT_EMPTY_ROWS: NotEmptyRow[] = [
  {
    name: 'a booking created in the period',
    stay: { fromToday: FUTURE_STAY_DAY, nights: 1 },
    period: [0, 0],
    expected: { bookingsCreated: 1, nights: 0 },
  },
  {
    name: 'a night in the period of a booking made long before',
    stay: { fromToday: -3, nights: 2, createdDaysAgo: MADE_LONG_AGO_DAYS },
    period: [-4, -1],
    expected: { bookingsCreated: 0, nights: 2 },
  },
];

for (const row of NOT_EMPTY_ROWS) {
  test(`B-26 AC-5: the hotels report is not empty with ${row.name} @BKG-RPT-001`, async ({
    api,
    admin,
    stayRoom,
  }) => {
    await createDayStay(api, stayRoom, row.stay);

    const response = await sendHotelsReport(admin, {
      ...buildReportPeriod(stayRoom.hotel.timeZone, ...row.period),
      hotelId: stayRoom.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const report = await readHotelsReport(response);
    expect(readHotelRow(report, stayRoom.hotel.id)).toMatchObject(row.expected);
    expect(report.empty).toBe(false);
  });
}
