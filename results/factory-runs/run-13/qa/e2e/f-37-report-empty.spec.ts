import { mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import type { Made } from '../support/accounts.ts';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import type { Caller } from '../support/hotels.ts';
import { createStayedHotel } from '../support/reports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

const EMPTY_REPORTS = [
  { kind: 'hotels', type: REPORTS_TEXT.typeHotels },
  { kind: 'staff', type: REPORTS_TEXT.typeStaff },
] as const;

interface EmptyWorld {
  page: Page;
  api: APIRequestContext;
  made: Made;
  admin: Caller;
}

/** A hotel with a stay, and the report of a type for it in a period without anything: the page shows it. */
async function openEmptyReport(world: EmptyWorld, type: string): Promise<AdminReportsPage> {
  const { hotel } = await createStayedHotel(world.admin, world.made);
  const reports = new AdminReportsPage(world.page);
  await reports.openAndBuildEmptyReport(world, { type, hotel: hotel.name });
  return reports;
}

for (const row of EMPTY_REPORTS) {
  test(`F-37 AC-3: the ${row.kind} report of a period without anything says there is no data instead of the table @BKG-RPT-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const reports = await openEmptyReport({ page, api, made, admin }, row.type);

    await expect(reports.noDataTitle).toBeVisible();
    await expect(reports.noDataHint).toBeVisible();
    await expect(reports.table).toHaveCount(0);
  });

  test(`F-37 AC-3: the download of the empty ${row.kind} report is disabled @BKG-RPT-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const reports = await openEmptyReport({ page, api, made, admin }, row.type);

    await expect(reports.noDataTitle).toBeVisible();
    await expect(reports.download).toBeDisabled();
  });
}

test('F-37 AC-3: a report with rows has its table and an enabled download, and no «Немає даних»', async ({
  page,
  api,
  made,
  admin,
}) => {
  const { hotel } = await createStayedHotel(admin, made);
  const reports = new AdminReportsPage(page);
  await reports.openAndBuildHotelsReport({ api, made }, hotel.name);

  await expect(reports.table).toBeVisible();
  await expect(reports.download).toBeEnabled();
  await expect(reports.noDataTitle).toHaveCount(0);
});
