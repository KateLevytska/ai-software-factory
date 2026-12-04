import { expect, mergeTests } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { REPORT_PAGE_TEXT, REPORT_TEXT } from '../support/admin-journey-texts.ts';
import { REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import {
  REPORT_PERIOD_FIRST_DAY,
  REPORT_PERIOD_LAST_DAY,
  REPORT_TYPES,
} from '../support/admin-journey.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { createBookableRoom } from '../support/bookings.ts';
import { addDays, readBrowserZone, readTodayIn } from '../support/dates.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { buildHotelPrefix } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { buildReportPeriod, createDayStay } from '../support/reports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, rooms);

const CSV_STAY_FROM_TODAY = -3;
const REPORTS_PATH = '/admin/reports';

test('F-37 AC-1: the form starts with the staff report for all hotels @BKG-RPT-001', async ({
  page,
  api,
  made,
}) => {
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  await new AdminReportsPage(page).open();

  await expect(page.getByRole('combobox', { name: REPORT_TEXT.type })).toHaveText(
    REPORT_TEXT.staffType
  );
  await expect(page.getByRole('combobox', { name: REPORT_TEXT.hotel })).toHaveText(
    REPORT_PAGE_TEXT.allHotels
  );
});

test('F-37 AC-1: the period calendar offers no day after today @BKG-RPT-001', async ({
  page,
  api,
  made,
}) => {
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const reports = new AdminReportsPage(page);
  await reports.open();
  await reports.openCalendar();

  await reports.expectDayDisabled(addDays(readTodayIn(readBrowserZone()), 1));
});

for (const row of REPORT_TYPES) {
  test(`F-37 AC-3: the ${row.name} report of a hotel with nothing in the period says there is no data and cannot be downloaded @BKG-RPT-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const { hotel } = await createBookableRoom(admin, made, {
      hotel: { timeZone: readBrowserZone() },
    });
    const period = buildReportPeriod(
      hotel.timeZone,
      REPORT_PERIOD_FIRST_DAY,
      REPORT_PERIOD_LAST_DAY
    );
    await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
    const reports = new AdminReportsPage(page);
    await reports.open();
    await reports.chooseType(row.type);
    await reports.chooseHotel(hotel.name);
    await reports.choosePeriod(period);
    await reports.build.click();

    await expect(page.getByText(REPORT_PAGE_TEXT.noData, { exact: true })).toBeVisible();
    await expect(reports.table).toHaveCount(0);
    await expect(reports.download).toBeDisabled();
  });
}

for (const start of ['=', '+', '-', '@']) {
  test(`F-37 AC-2: a hotel name that starts with ${start} is saved as text in the CSV file @BKG-RPT-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const name = `${start}${buildHotelPrefix()}`;
    const bookable = await createBookableRoom(admin, made, {
      hotel: { name, timeZone: readBrowserZone() },
    });
    await createDayStay(api, bookable, {
      fromToday: CSV_STAY_FROM_TODAY,
      nights: 1,
      status: StoredStatus.Confirmed,
    });
    const period = buildReportPeriod(
      bookable.hotel.timeZone,
      REPORT_PERIOD_FIRST_DAY,
      REPORT_PERIOD_LAST_DAY
    );
    await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
    const reports = new AdminReportsPage(page);
    await reports.open();
    await reports.buildReport({ type: REPORT_TEXT.hotelsType, hotel: name, period });
    await expect(reports.locateRow(name)).toHaveCount(1);
    const lines = await reports.saveCsv();

    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(name);
    expect(lines[1]).not.toMatch(/^"?[=+\-@]/);
  });
}

test('F-37 AC-4: a missing period shows its error at the period, «Побудувати» is disabled and nothing is sent @BKG-INV-003', async ({
  page,
  api,
  made,
}) => {
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const reports = new AdminReportsPage(page);
  await reports.open();
  const requests = recordApiRequests(page);
  await reports.openCalendar();
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { level: 1, name: REPORT_TEXT.heading }).click();

  await expect(page.getByText(REPORT_PAGE_TEXT.periodMissing)).toBeVisible();
  await expect(reports.build).toBeDisabled();
  expect(requests.filter(request => request.path.startsWith(REPORTS_PATH))).toEqual([]);
});

test("F-37 AC-4: a 422 for a period past today is shown at the period in the client's words @BKG-RPT-001", async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel } = await createBookableRoom(admin, made, {
    hotel: { timeZone: readBrowserZone() },
  });
  const period = buildReportPeriod(hotel.timeZone, REPORT_PERIOD_FIRST_DAY, REPORT_PERIOD_LAST_DAY);
  const raw = 'raw server text for the period';
  await page.route(`**${REPORTS_PATH}/**`, route =>
    route.fulfill({
      status: 422,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        title: 'Unprocessable',
        status: 422,
        errors: [{ field: 'to', message: raw }],
      }),
    })
  );
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const reports = new AdminReportsPage(page);
  await reports.open();
  await reports.chooseHotel(hotel.name);
  await reports.choosePeriod(period);
  await reports.build.click();

  await expect(page.getByText(REPORTS_TEXT.futurePeriod)).toBeVisible();
  await expect(page.getByText(raw)).toHaveCount(0);
});
