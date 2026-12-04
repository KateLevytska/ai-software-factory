import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import { readBrowserDayAfter } from '../support/dates.ts';
import type { BrowserVisit } from '../support/admin-rooms.ts';
import type { Caller } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

/** Builds the report of a stayed hotel with its request failing; returns the hotel's name once the error shows. */
async function buildFailedReport(
  reports: AdminReportsPage,
  visit: BrowserVisit & { admin: Caller }
): Promise<string> {
  const { hotel, period } = await reports.openWithStayedHotel(visit);
  await reports.failNextReportRequest();
  await reports.buildReport({ type: REPORTS_TEXT.typeHotels, hotel, period });
  await expect(reports.errorState).toBeVisible();
  return hotel;
}

const MIDDLE_DAY_OF_MONTH = '10';
const NEXT_MONTH_AHEAD = 1;

test('F-37 AC-1: the type list offers the staff and the hotels report', async ({
  page,
  api,
  made,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  await expect(reports.type).toContainText(REPORTS_TEXT.typeStaff);

  await reports.type.click();

  await expect(page.getByRole('option')).toHaveText([
    REPORTS_TEXT.typeStaff,
    REPORTS_TEXT.typeHotels,
  ]);
});

test('F-37 AC-1: the hotel list starts with «Усі готелі» and offers a hotel by its name', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  await expect(reports.hotel).toContainText(REPORTS_TEXT.allHotels);

  await reports.hotel.click();

  await expect(page.getByRole('option').first()).toHaveText(REPORTS_TEXT.allHotels);
  await expect(page.getByRole('option', { name: hotel.name, exact: true })).toBeVisible();
});

test('F-37 AC-1: the calendar does not offer tomorrow, a day that has not come', async ({
  page,
  api,
  made,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  const tomorrow = await readBrowserDayAfter(page, 1);
  const panel = await reports.openCalendar();
  if (tomorrow.monthsAhead === NEXT_MONTH_AHEAD) await reports.showNextMonth(panel);

  await expect(
    panel
      .getByRole('gridcell', { name: new RegExp(`\\b${tomorrow.day}, \\d{4}$`) })
      .filter({ hasText: /\d/ })
  ).toBeDisabled();
});

test('F-37 AC-1: the calendar offers today', async ({ page, api, made }) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  const today = await readBrowserDayAfter(page, 0);

  const panel = await reports.openCalendar();

  await expect(
    panel
      .getByRole('gridcell', { name: new RegExp(`\\b${today.day}, \\d{4}$`) })
      .filter({ hasText: /\d/ })
  ).toBeEnabled();
});

test('F-37 AC-1: a day of the open calendar can be pressed with a real click, nothing of the page lies over it', async ({
  page,
  api,
  made,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  const panel = await reports.openCalendarAtPreviousMonth();

  await reports
    .locateDay(panel, `2000-01-${MIDDLE_DAY_OF_MONTH}`)
    .click({ trial: true, timeout: 5000 });
});

test('F-37 AC-1: before the first report the page says no report is built and shows no table', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });

  await expect(reports.beforeTitle).toBeVisible();
  await expect(reports.table).toHaveCount(0);
  await expect(reports.download).toHaveCount(0);
  expect(requests.filter(request => request.path.startsWith('/admin/reports'))).toEqual([]);
});

test('F-37 AC-1: while the report is built the button is busy and the table is not there yet', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const { hotel, period } = await reports.openWithStayedHotel({ api, made, admin });
  const release = await reports.holdNextReportRequest();

  await reports.buildReport({ type: REPORTS_TEXT.typeHotels, hotel, period });

  await expect(reports.main.getByRole('button', { name: REPORTS_TEXT.building })).toBeDisabled();
  await expect(reports.table).toHaveCount(0);
  release();
  await expect(reports.table).toBeVisible();
  await expect(reports.build).toBeEnabled();
});

test('F-37 AC-1: a failed request shows a message and «Повторити», and the form keeps what was entered', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const hotel = await buildFailedReport(reports, { api, made, admin });

  await expect(reports.table).toHaveCount(0);
  await expect(reports.hotel).toContainText(hotel);
  await expect(reports.period).not.toHaveValue('');
  await expect(reports.retry).toBeVisible();
});

test('F-37 AC-1: «Повторити» builds the report again with the same choice', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  const hotel = await buildFailedReport(reports, { api, made, admin });
  await expect(reports.errorState).toBeVisible();

  await reports.retry.click();

  await expect(reports.locateRow(hotel)).toBeVisible();
  await expect(reports.errorState).toHaveCount(0);
});

test('F-37 AC-1: the page with a built report has one h1 and no skipped heading level', async ({
  page,
  api,
  made,
  admin,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.buildStayedHotelsReport({ api, made, admin });

  await expect(reports.table).toBeVisible();
  await reports.expectHeadingsInOrder();
});
