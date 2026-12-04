import { expect, mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import { AccountRole, type Made } from '../support/accounts.ts';
import { REPORT_TEXT } from '../support/admin-journey-texts.ts';
import {
  buildCsvLine,
  createConfirmedPastStay,
  formatMoney,
  NIGHTS_IN_PERIOD,
  REPORT_TYPES,
  type ReportedStay,
} from '../support/admin-journey.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { readBrowserIsoDayAfter } from '../support/dates.ts';
import type { Caller } from '../support/hotels.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { buildSpacedPattern } from '../support/card-texts.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, rooms);

/** What a test of the journey gets from the fixtures. */
interface ReportFixtures {
  page: Page;
  api: APIRequestContext;
  made: Made;
  admin: Caller;
}

/** What the journey's reports are built from: a hotel, its receptionist and a confirmed past stay. */
async function buildReportOfStay(
  fixtures: ReportFixtures,
  type: string
): Promise<{ stay: ReportedStay; reports: AdminReportsPage }> {
  const stay = await createConfirmedPastStay(fixtures, fixtures.admin);
  await createBrowserUserSession(fixtures, AccountRole.Admin);
  const reports = new AdminReportsPage(fixtures.page);
  await reports.open();
  await reports.buildReport({ type, hotel: stay.desk.hotel.name, period: stay.period });
  await expect(reports.table).toBeVisible();
  return { stay, reports };
}

test('Q-04 AC-3: the staff report counts the booking the receptionist confirmed @BKG-RPT-001 @BKG-STAFF-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { stay, reports } = await buildReportOfStay(
    { page, api, made, admin },
    REPORT_TEXT.staffType
  );

  const row = reports.locateBodyRows().filter({ hasText: stay.desk.lastName });
  await expect(row).toHaveCount(1);
  await expect(row.getByRole('rowheader')).toHaveText(new RegExp(stay.desk.lastName, 'i'));
  await expect(row.getByRole('cell')).toHaveText(['1', '0', '0', '0']);
});

test('Q-04 AC-3: the hotels report shows the nights inside the period and their share of the price @BKG-RPT-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { stay, reports } = await buildReportOfStay(
    { page, api, made, admin },
    REPORT_TEXT.hotelsType
  );

  const row = reports.locateRow(stay.desk.hotel.name);
  await expect(row).toHaveCount(1);
  const revenue = await formatMoney(page, stay.desk.room.pricePerNight.amount * NIGHTS_IN_PERIOD);
  await expect(row.getByRole('rowheader')).toHaveText(stay.desk.hotel.name);
  await expect(row.getByRole('cell')).toHaveText([
    '1',
    String(NIGHTS_IN_PERIOD),
    buildSpacedPattern(revenue),
    '—',
  ]);
});

for (const row of REPORT_TYPES) {
  test(`Q-04 AC-3: the CSV file of the ${row.name} report has the rows of the table @BKG-RPT-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const { reports } = await buildReportOfStay({ page, api, made, admin }, row.type);

    const tableRows = await reports.readRows();
    expect(tableRows).toHaveLength(2);
    const csvLines = await reports.saveCsv();
    expect(csvLines).toEqual(tableRows.map(cells => buildCsvLine(cells)));
  });
}

test('F-37 AC-1: a day of the open period calendar can be pressed with the mouse', async ({
  page,
  api,
  made,
}) => {
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const reports = new AdminReportsPage(page);
  await reports.open();
  const panel = await reports.openCalendar();
  const day = reports.locateDay(panel, await readBrowserIsoDayAfter(page, 0));
  // what a mouse reaches: the element at the middle of the day is the day, not a card laid over it
  await expect
    .poll(() =>
      day.evaluate(cell => {
        const box = cell.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return hit !== null && cell.contains(hit);
      })
    )
    .toBe(true);
  await expect(day).not.toHaveAttribute('aria-selected', 'true');
  await day.click();
  // the press took effect: the day is now the chosen start of the period
  await expect(day).toHaveAttribute('aria-selected', 'true');
});
