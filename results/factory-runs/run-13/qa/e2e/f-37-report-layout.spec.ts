import { mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import type { Made } from '../support/accounts.ts';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as desks } from '../support/fixtures/desk.ts';
import { REPORTS_TEXT } from '../support/admin-reports-texts.ts';
import type { FrontDesk } from '../support/desk.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { REPORT_TODAY_PERIOD_DAYS, createReportedDeskWork } from '../support/reports.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { AdminReportsPage } from './admin-reports.page.ts';

const test = mergeTests(browser, desks);

enum ReportsPageState {
  Before = 'the page before the first report',
  Staff = 'the staff report',
  Hotels = 'the hotels report',
  NoData = 'the empty report',
  Error = 'the failed request',
}

interface ReportsStateVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
  frontDesk: FrontDesk;
}

/** Brings the page into the state, for the hotel of the desk (its receptionist has worked today). */
async function showState(visit: ReportsStateVisit, state: ReportsPageState): Promise<void> {
  const reports = new AdminReportsPage(visit.page);
  const hotel = visit.frontDesk.hotel.name;
  const today = { hotel, days: REPORT_TODAY_PERIOD_DAYS };
  if (state === ReportsPageState.Before) {
    await reports.openAsAdmin(visit);
    await expect(reports.beforeTitle).toBeVisible();
  } else if (state === ReportsPageState.Staff) {
    await reports.openAndBuildReport(visit, today);
    await expect(reports.table).toBeVisible();
  } else if (state === ReportsPageState.Hotels) {
    await reports.openAndBuildReport(visit, { ...today, type: REPORTS_TEXT.typeHotels });
    await expect(reports.table).toBeVisible();
  } else if (state === ReportsPageState.NoData) {
    await reports.openAndBuildEmptyReport(visit, { type: REPORTS_TEXT.typeStaff, hotel });
    await expect(reports.noDataTitle).toBeVisible();
  } else {
    await reports.failNextReportRequest();
    await reports.openAndBuildReport(visit, today);
    await expect(reports.errorState).toBeVisible();
  }
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(ReportsPageState)) {
    test(`F-37 AC-6: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      frontDesk,
    }) => {
      await createReportedDeskWork(api, made, frontDesk);
      await setViewport(page, width);

      await showState({ page, api, made, frontDesk }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
