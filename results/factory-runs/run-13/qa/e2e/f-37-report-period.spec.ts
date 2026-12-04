import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_API_PATH, REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import { recordApiRequests } from '../support/network.ts';
import { REPORT_PERIOD_DAYS, createStayedHotel } from '../support/reports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

const RAW_SERVER_WORDS = 'to must not be later than today (raw server message)';

test('F-37 AC-4: before the period field is touched it shows no error', async ({
  page,
  api,
  made,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });

  await expect(reports.beforeTitle).toBeVisible();
  await reports.expectNoPeriodError(REPORTS_TEXT.periodRequired);
});

test('F-37 AC-4: a period left empty shows «Оберіть період звіту» at its field', async ({
  page,
  api,
  made,
}) => {
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });

  await reports.period.focus();
  await reports.period.blur();

  await reports.expectPeriodError(REPORTS_TEXT.periodRequired);
});

test('F-37 AC-4: with no period «Побудувати» is disabled and nothing is sent', async ({
  page,
  api,
  made,
}) => {
  const requests = recordApiRequests(page);
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  await reports.period.focus();
  await reports.period.blur();
  await reports.expectPeriodError(REPORTS_TEXT.periodRequired);

  await reports.build.click({ force: true });

  await expect(reports.build).toBeDisabled();
  await expect(reports.beforeTitle).toBeVisible();
  expect(requests.filter(request => request.path.startsWith(REPORTS_API_PATH))).toEqual([]);
});

test('F-37 AC-4: a 422 for the period is shown at the period field in the page’s words, not the server’s', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel } = await createStayedHotel(admin, made);
  const reports = new AdminReportsPage(page);
  await reports.openAsAdmin({ api, made });
  const period = await reports.readPeriodDays(...REPORT_PERIOD_DAYS);
  await reports.failNextReportRequestOnField({ field: 'to', message: RAW_SERVER_WORDS });

  await reports.buildReport({ hotel: hotel.name, period });

  await reports.expectPeriodError(REPORTS_TEXT.futurePeriod);
  await expect(page.getByText(RAW_SERVER_WORDS)).toHaveCount(0);
  await expect(reports.table).toHaveCount(0);
  await expect(reports.errorState).toHaveCount(0);
});
