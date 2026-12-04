import type { APIRequestContext, Page } from '@playwright/test';
import { AccountRole, type Made } from './accounts.ts';
import { REPORT_TEXT } from './admin-journey-texts.ts';
import { readBrowserZone } from './dates.ts';
import { createFrontDesk, type BrowserDesk } from './desk.ts';
import { DeskAnswer, expectDeskAnswered, sendDeskAnswer } from './desk-answers.ts';
import { StoredStatus } from './free-rooms.ts';
import type { Caller } from './hotels.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { buildReportPeriod, createDayStay } from './reports.ts';
import { AppRoute } from './routes.ts';

/** The past stay of the reports journey: it began six days ago and lasts four nights, the nights of days -6 to -3. */
const PAST_STAY_FROM_TODAY = -6;
const PAST_STAY_NIGHTS = 4;
/** The period asked for: days -5 to today, so it holds three of the four nights and today's confirmation. */
export const REPORT_PERIOD_FIRST_DAY = -5;
export const REPORT_PERIOD_LAST_DAY = 0;
export const NIGHTS_IN_PERIOD = 3;

/** The days from today of a stay that is still open, and the side of the photos the browser is given. */
export const OPEN_STAY_FROM_TODAY = 20;
export const PHOTO_SIDE_PX = 1000;

/** What a test needs to put a user into the page it drives and to make its data (`BrowserVisit` of admin-rooms.ts has no page). */
export interface PageVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
}

/** The two reports of the reports page, by the type's word. */
export const REPORT_TYPES = [
  { name: 'staff', type: REPORT_TEXT.staffType },
  { name: 'hotels', type: REPORT_TEXT.hotelsType },
] as const;

/** The area a person of a role is led to from the admin's pages (F-02 AC-2). */
export const AREA_OF_ROLE = [
  { role: AccountRole.Customer, area: AppRoute.Profile },
  { role: AccountRole.Receptionist, area: AppRoute.Reception },
] as const;

/** What the reports journey asks the reports about. */
export interface ReportedStay {
  desk: BrowserDesk;
  period: { from: string; to: string };
}

/**
 * A hotel and its receptionist, in the zone of the machine the browser runs on (so the calendar and
 * the hotel agree on today); a past stay stored through test support, which the receptionist then
 * confirms as the desk does.
 */
export async function createConfirmedPastStay(
  visit: { api: APIRequestContext; made: Made },
  admin: Caller
): Promise<ReportedStay> {
  const desk = await createFrontDesk(admin, visit.made, { timeZone: readBrowserZone() });
  const bookingId = await createDayStay(
    visit.api,
    { hotel: desk.hotel, room: desk.room },
    { fromToday: PAST_STAY_FROM_TODAY, nights: PAST_STAY_NIGHTS, status: StoredStatus.Requested }
  );
  await expectDeskAnswered(
    await sendDeskAnswer(visit.api, { token: desk.token, bookingId, answer: DeskAnswer.Confirm })
  );
  return {
    desk,
    period: buildReportPeriod(desk.hotel.timeZone, REPORT_PERIOD_FIRST_DAY, REPORT_PERIOD_LAST_DAY),
  };
}

/** An amount as the shared price formatter writes it in the page: the product's currency and locale, with its kopiykas. */
export async function formatMoney(page: Page, amount: number): Promise<string> {
  const { locale, currency } = PRODUCT_CONFIG.identity;
  return page.evaluate(
    ({ value, where, code }) =>
      new Intl.NumberFormat(where, { style: 'currency', currency: code }).format(value),
    { value: amount, where: locale, code: currency }
  );
}

/** A row of cells as a CSV line: a cell with a comma or a quote is quoted, as a spreadsheet reads it. */
export function buildCsvLine(cells: string[]): string {
  return cells
    .map(cell => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell))
    .join(',');
}
