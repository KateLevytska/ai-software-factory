import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_TEXT, STAFF_COLUMNS, buildScopeLine } from '../support/admin-reports-texts.ts';
import type { FrontDesk } from '../support/desk.ts';
import {
  REPORT_DESK_WORK,
  REPORT_TODAY_PERIOD_DAYS,
  createReportedDeskWork,
} from '../support/reports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

/** The name the staff report writes for the receptionist of a desk. */
function readReceptionistName(desk: FrontDesk): string {
  return `${desk.firstName} ${desk.lastName}`;
}

test('F-37 AC-1: the staff report of one hotel is a table with the five columns @BKG-RPT-001', async ({
  page,
  api,
  made,
  frontDesk,
}) => {
  await createReportedDeskWork(api, made, frontDesk);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { hotel: frontDesk.hotel.name, days: REPORT_TODAY_PERIOD_DAYS }
  );

  await expect(reports.table).toBeVisible();
  await reports.expectColumns(STAFF_COLUMNS);
});

test("F-37 AC-1: the staff report shows the receptionist's confirmed, rejected, asked-to-call and created bookings @BKG-RPT-001", async ({
  page,
  api,
  made,
  frontDesk,
}) => {
  await createReportedDeskWork(api, made, frontDesk);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { hotel: frontDesk.hotel.name, days: REPORT_TODAY_PERIOD_DAYS }
  );

  await reports.expectRowCells(readReceptionistName(frontDesk), [
    String(REPORT_DESK_WORK.confirmed),
    String(REPORT_DESK_WORK.rejected),
    String(REPORT_DESK_WORK.calls),
    String(REPORT_DESK_WORK.created),
  ]);
});

test('F-37 AC-1: with one hotel chosen the staff report has only that hotel’s receptionist @BKG-RPT-001', async ({
  page,
  api,
  made,
  frontDesk,
  otherDesk,
}) => {
  await createReportedDeskWork(api, made, frontDesk);
  await createReportedDeskWork(api, made, otherDesk);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { hotel: frontDesk.hotel.name, days: REPORT_TODAY_PERIOD_DAYS }
  );

  await expect(reports.locateRow(readReceptionistName(frontDesk))).toBeVisible();
  await expect(reports.locateRow(readReceptionistName(otherDesk))).toHaveCount(0);
  await reports.expectRowCount(1);
});

test('F-37 AC-1: with «Усі готелі» the staff report lists the receptionists of every hotel @BKG-RPT-001', async ({
  page,
  api,
  made,
  frontDesk,
  otherDesk,
}) => {
  await createReportedDeskWork(api, made, frontDesk);
  await createReportedDeskWork(api, made, otherDesk);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport({ api, made }, { days: REPORT_TODAY_PERIOD_DAYS });

  await expect(reports.locateRow(readReceptionistName(frontDesk))).toBeVisible();
  await expect(reports.locateRow(readReceptionistName(otherDesk))).toBeVisible();
});

test('F-37 AC-1: the report’s title and period line name the staff report, the hotel and the period', async ({
  page,
  api,
  made,
  frontDesk,
}) => {
  await createReportedDeskWork(api, made, frontDesk);
  const reports = new AdminReportsPage(page);
  const period = await reports.openAndBuildReport(
    { api, made },
    { hotel: frontDesk.hotel.name, days: REPORT_TODAY_PERIOD_DAYS }
  );

  await expect(
    reports.main.getByRole('heading', { level: 2, name: REPORTS_TEXT.staffTitle })
  ).toBeVisible();
  await expect(reports.main.getByText(buildScopeLine(frontDesk.hotel.name, period))).toBeVisible();
});
