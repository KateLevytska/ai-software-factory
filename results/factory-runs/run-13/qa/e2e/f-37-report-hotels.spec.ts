import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { HOTELS_COLUMNS, REPORTS_TEXT, buildScopeLine } from '../support/admin-reports-texts.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { formatScore } from '../support/customer-journey.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { createSignedInCustomer } from '../support/profile.ts';
import {
  REPORT_PERIOD_DAYS,
  REPORT_REVENUE,
  REPORT_STAY_NIGHTS,
  REPORT_TODAY_PERIOD_DAYS,
  createStayedHotel,
} from '../support/reports.ts';
import { createReviews } from '../support/reviews.ts';
import { AdminReportsPage } from './admin-reports.page.ts';
import { CardsPage } from './cards.page.ts';

const test = mergeTests(browser, desks);

const RATINGS = [{ rating: 5 }, { rating: 4 }];
const MEAN_OF_RATINGS = 4.5;
const BOOKINGS_OF_STAY = 1;

test('F-37 AC-1: the hotels report is a table with the five columns @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.buildStayedHotelsReport({ api, made, admin });

  await expect(reports.table).toBeVisible();
  await reports.expectColumns([...HOTELS_COLUMNS]);
});

test('F-37 AC-1: the hotels report shows the bookings and the nights of the hotel in the period @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const hotel = await reports.buildStayedHotelsReport({ api, made, admin });

  const row = reports.locateRow(hotel);
  await expect(row).toBeVisible();
  const [name, bookings, nights] = await reports.readRow(row);
  expect([name, bookings, nights]).toEqual([
    hotel,
    String(BOOKINGS_OF_STAY),
    String(REPORT_STAY_NIGHTS),
  ]);
});

test('F-37 AC-1: the hotels report writes the revenue as the shared price formatter does @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const hotel = await reports.buildStayedHotelsReport({ api, made, admin });

  const row = reports.locateRow(hotel);
  await expect(row).toBeVisible();
  const expected = await new CardsPage(page).readPrice(REPORT_REVENUE);
  await expect(row.getByRole('cell').nth(2)).toHaveText(expected);
});

test('F-37 AC-1: a hotel without a rating in the period shows «—» as its mean rating @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const hotel = await reports.buildStayedHotelsReport({ api, made, admin });

  const row = reports.locateRow(hotel);
  await expect(row).toBeVisible();
  expect((await reports.readRow(row))[4]).toBe(REPORTS_TEXT.noRating);
});

test('F-37 AC-1: the mean rating of a hotel is shown with one decimal @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stayRoom = await createBookableRoom(admin, made);
  const customer = await createSignedInCustomer(api, made);
  await createReviews(api, { stayRoom, customer }, RATINGS);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { type: REPORTS_TEXT.typeHotels, hotel: stayRoom.hotel.name, days: REPORT_TODAY_PERIOD_DAYS }
  );

  await expect(reports.locateRow(stayRoom.hotel.name).getByRole('cell').nth(3)).toHaveText(
    formatScore(MEAN_OF_RATINGS)
  );
});

test('F-37 AC-1: with one hotel chosen the hotels report has only that hotel @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const other = await createStayedHotel(admin, made);
  const reports = new AdminReportsPage(page);
  const hotel = await reports.buildStayedHotelsReport({ api, made, admin });

  await expect(reports.locateRow(hotel)).toBeVisible();
  await expect(reports.locateRow(other.hotel.name)).toHaveCount(0);
  await reports.expectRowCount(1);
});

test('F-37 AC-1: with «Усі готелі» the hotels report lists every hotel that has bookings @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const first = await createStayedHotel(admin, made);
  const second = await createStayedHotel(admin, made);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { type: REPORTS_TEXT.typeHotels, days: REPORT_PERIOD_DAYS }
  );

  await expect(reports.locateRow(first.hotel.name)).toBeVisible();
  await expect(reports.locateRow(second.hotel.name)).toBeVisible();
});

test('F-37 AC-1: the report’s title and period line name the hotels report, the hotels and the period', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel } = await createStayedHotel(admin, made, `QA ${buildLetterToken()}`);
  const reports = new AdminReportsPage(page);
  const period = await reports.openAndBuildReport(
    { api, made },
    { type: REPORTS_TEXT.typeHotels, days: REPORT_PERIOD_DAYS }
  );

  await expect(
    reports.main.getByRole('heading', { level: 2, name: REPORTS_TEXT.hotelsTitle })
  ).toBeVisible();
  await expect(
    reports.main.getByText(buildScopeLine(REPORTS_TEXT.allHotels, period))
  ).toBeVisible();
  await expect(reports.locateRow(hotel.name)).toBeVisible();
});
