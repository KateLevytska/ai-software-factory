import { mergeTests, type Download } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import { normalizeSpaces, parseCsv } from '../support/csv.ts';
import { buildLetterToken } from '../support/hotels.ts';
import {
  REPORT_PERIOD_DAYS,
  REPORT_TODAY_PERIOD_DAYS,
  createReportedDeskWork,
  createStayedHotel,
} from '../support/reports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

const FORMULA_STARTS = ['=', '+', '-', '@'] as const;

/** The rows of the saved file as plain cells, the header first. */
async function readSavedRows(reports: AdminReportsPage, download: Download): Promise<string[][]> {
  const file = await reports.readDownloadText(download);
  return parseCsv(file).map(cells => cells.map(normalizeSpaces));
}

test('F-37 AC-2: the hotels report downloads as a CSV with the columns and the rows of the table', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel } = await createStayedHotel(admin, made);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildReport(
    { api, made },
    { type: REPORTS_TEXT.typeHotels, hotel: hotel.name, days: REPORT_PERIOD_DAYS }
  );
  await expect(reports.locateRow(hotel.name)).toBeVisible();

  const [header, ...rows] = await readSavedRows(reports, await reports.saveDownload());

  expect(header).toEqual(await reports.readColumns());
  expect(rows).toEqual(await reports.readBodyRows());
  expect(rows.map(cells => cells[0])).toContain(hotel.name);
});

test('F-37 AC-2: the staff report downloads as a CSV with the columns and the rows of the table', async ({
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

  const [header, ...rows] = await readSavedRows(reports, await reports.saveDownload());

  expect(header).toEqual(await reports.readColumns());
  expect(rows).toEqual(await reports.readBodyRows());
  expect(rows).toHaveLength(1);
});

for (const start of FORMULA_STARTS) {
  test(`F-37 AC-2: a name that starts with ${start} is saved as text, not as a formula`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const name = `${start}${buildLetterToken()}`;
    const { hotel } = await createStayedHotel(admin, made, name);
    expect(hotel.name).toBe(name);
    const reports = new AdminReportsPage(page);
    await reports.openAndBuildHotelsReport({ api, made }, name);
    await expect(reports.locateRow(name)).toBeVisible();

    const [, firstRow] = await readSavedRows(reports, await reports.saveDownload());

    const cell = firstRow?.[0] ?? '';
    expect(cell.endsWith(name)).toBe(true);
    expect(FORMULA_STARTS.some(trigger => cell.startsWith(trigger))).toBe(false);
  });
}
