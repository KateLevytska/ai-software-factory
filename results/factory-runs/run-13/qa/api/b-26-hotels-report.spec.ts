import { createBookableRoom, EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/bookings.ts';
import { HttpStatus } from '../support/http.ts';
import {
  buildHotelReportQuery,
  buildReportPeriod,
  createDayStay,
  expectHotelsReport,
  MADE_LONG_AGO_DAYS,
  readHotelRow,
  readHotelsReport,
  sendHotelsReport,
  type DayStay,
} from '../support/reports.ts';
import { createReviews, type ReviewBody } from '../support/reviews.ts';

const FIRST_STAY_DAY = 20;
const STAY_GAP_DAYS = 5;
const WIDE_PERIOD_DAYS = 15;
const PAST_PERIOD_END_DAYS = 5;
const TEN_DAYS_AGO = WIDE_PERIOD_DAYS - PAST_PERIOD_END_DAYS;
const MADE_NOW: DayStay = { fromToday: FIRST_STAY_DAY, nights: 1 };
const MADE_TEN_DAYS_AGO: DayStay = { ...MADE_NOW, createdDaysAgo: TEN_DAYS_AGO };
const MADE_LONG_AGO: DayStay = { ...MADE_NOW, createdDaysAgo: MADE_LONG_AGO_DAYS };

interface CreatedRow {
  name: string;
  stays: DayStay[];
  period: [number, number];
  bookingsCreated: number;
}

// Days are counted from today in the hotel's zone; the stays differ only in the day they were made, and are spread so that no two overlap.
const CREATED_ROWS: CreatedRow[] = [
  {
    name: 'the bookings created in the period are counted per hotel',
    stays: [
      MADE_NOW,
      { ...MADE_NOW, fromToday: FIRST_STAY_DAY + STAY_GAP_DAYS },
      { ...MADE_LONG_AGO, fromToday: FIRST_STAY_DAY + 2 * STAY_GAP_DAYS },
    ],
    period: [0, 0],
    bookingsCreated: 2,
  },
  {
    name: 'bookings made before and after the period are not counted in it',
    stays: [MADE_NOW, { ...MADE_LONG_AGO, fromToday: FIRST_STAY_DAY + STAY_GAP_DAYS }],
    period: [-WIDE_PERIOD_DAYS, -PAST_PERIOD_END_DAYS],
    bookingsCreated: 0,
  },
  {
    name: 'a booking made ten days ago is counted in the period that holds that day',
    stays: [MADE_TEN_DAYS_AGO],
    period: [-WIDE_PERIOD_DAYS, -PAST_PERIOD_END_DAYS],
    bookingsCreated: 1,
  },
];

for (const row of CREATED_ROWS) {
  test(`B-26 AC-2: ${row.name} @BKG-RPT-001`, async ({ api, admin, stayRoom }) => {
    for (const stay of row.stays) await createDayStay(api, stayRoom, stay);

    const response = await sendHotelsReport(
      admin,
      buildHotelReportQuery(stayRoom.hotel, row.period)
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    const hotelRow = readHotelRow(await readHotelsReport(response), stayRoom.hotel.id);
    expect(hotelRow.bookingsCreated).toBe(row.bookingsCreated);
  });
}

test('B-26 AC-2: with a hotel the report has that hotel only, with its name @BKG-RPT-001', async ({
  admin,
  stayRoom,
}) => {
  const response = await sendHotelsReport(admin, {
    ...buildReportPeriod(stayRoom.hotel.timeZone, 0, 0),
    hotelId: stayRoom.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readHotelsReport(response);
  expect(report.items.map(item => item.hotelId)).toEqual([stayRoom.hotel.id]);
  expect(report.items[0]?.name).toBe(stayRoom.hotel.name);
});

test('B-26 AC-2: for all hotels the hotel has its row @BKG-RPT-001', async ({
  api,
  admin,
  stayRoom,
}) => {
  await createDayStay(api, stayRoom, MADE_NOW);

  const response = await sendHotelsReport(admin, buildReportPeriod(stayRoom.hotel.timeZone, 0, 0));

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(readHotelRow(await readHotelsReport(response), stayRoom.hotel.id)).toMatchObject({
    name: stayRoom.hotel.name,
    bookingsCreated: 1,
  });
});

interface RatingRow {
  name: string;
  reviews: ReviewBody[];
  stays: DayStay[];
  period: [number, number];
  meanRating: number | null;
}

const MEAN_RATING_ROWS: RatingRow[] = [
  {
    name: 'the mean rating is the mean of the stars of the reviews left, comments without stars not counted',
    reviews: [{ rating: 5 }, { rating: 4 }, { comment: 'Nice stay' }],
    stays: [],
    period: [0, 0],
    meanRating: 4.5,
  },
  {
    name: 'the mean rating has one decimal',
    reviews: [{ rating: 5 }, { rating: 4 }, { rating: 4 }],
    stays: [],
    period: [0, 0],
    meanRating: 4.3,
  },
  {
    name: 'the mean rating is null without a review in the period',
    reviews: [],
    stays: [MADE_NOW],
    period: [0, 0],
    meanRating: null,
  },
  {
    name: 'a review left today is not in the mean of an earlier period',
    reviews: [{ rating: 5 }],
    stays: [],
    period: [-WIDE_PERIOD_DAYS, -PAST_PERIOD_END_DAYS],
    meanRating: null,
  },
];

for (const row of MEAN_RATING_ROWS) {
  test(`B-26 AC-2: ${row.name} @BKG-REV-001`, async ({ api, admin, customer, stayRoom }) => {
    await createReviews(api, { stayRoom, customer }, row.reviews);
    for (const stay of row.stays) await createDayStay(api, stayRoom, stay);

    const response = await sendHotelsReport(
      admin,
      buildHotelReportQuery(stayRoom.hotel, row.period)
    );

    expect(response.status()).toBe(HttpStatus.Ok);
    expect((await readHotelsReport(response)).items).toMatchObject([
      { hotelId: stayRoom.hotel.id, meanRating: row.meanRating },
    ]);
  });
}

for (const zone of [EASTERN_ZONE, WESTERN_ZONE]) {
  test(`B-26 AC-2: a booking made now is counted on the day of the hotel's zone ${zone} @BKG-INV-004`, async ({
    api,
    admin,
    made,
  }) => {
    const bookable = await createBookableRoom(admin, made, { hotel: { timeZone: zone } });
    await createDayStay(api, bookable, MADE_NOW);

    const response = await sendHotelsReport(admin, {
      ...buildReportPeriod(zone, 0, 0),
      hotelId: bookable.hotel.id,
    });
    const yesterday = await expectHotelsReport(admin, {
      ...buildReportPeriod(zone, -1, -1),
      hotelId: bookable.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(readHotelRow(await readHotelsReport(response), bookable.hotel.id).bookingsCreated).toBe(
      1
    );
    expect(readHotelRow(yesterday, bookable.hotel.id).bookingsCreated).toBe(0);
  });
}
