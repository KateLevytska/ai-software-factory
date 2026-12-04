import { readFile } from 'node:fs/promises';
import { expect, type Download, type Locator, type Page } from '@playwright/test';
import { AccountRole, type Session } from '../support/accounts.ts';
import {
  REPORT_FAILURE_STATUS,
  REPORTS_API_PATH,
  REPORTS_TEXT,
} from '../support/admin-reports-texts.ts';
import type { BrowserVisit } from '../support/admin-rooms.ts';
import { createBrowserSession, createBrowserUserSession } from '../support/browser-session.ts';
import { DATE_APPLY, DATE_NEXT_MONTH, DATE_PREVIOUS_MONTH } from '../support/choice-texts.ts';
import { normalizeSpaces } from '../support/csv.ts';
import { MONTHS_PER_YEAR, readBrowserIsoDayAfter, readMonthName } from '../support/dates.ts';
import { HttpStatus } from '../support/http.ts';
import type { Caller } from '../support/hotels.ts';
import { isApiUrl } from '../support/network.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  REPORT_EMPTY_PERIOD_DAYS,
  REPORT_PERIOD_DAYS,
  createStayedHotel,
} from '../support/reports.ts';
import { ShellRoute } from '../support/routes.ts';
import { ChoicesPage } from './choices.page.ts';

const ISO_YEAR_END = 4;
const ISO_MONTH_END = 7;
const BYTE_ORDER_MARK_CODE = 0xfeff;

/** The months from year 0 of an ISO date: the difference of two is the clicks between their months. */
function countMonths(date: string): number {
  return (
    Number(date.slice(0, ISO_YEAR_END)) * MONTHS_PER_YEAR +
    Number(date.slice(ISO_YEAR_END + 1, ISO_MONTH_END))
  );
}

/** An ISO day moved by whole months (the first of the month is enough for a calendar to show it). */
function addMonths(isoDay: string, months: number): string {
  const total = countMonths(isoDay) + months - 1;
  const year = Math.floor(total / MONTHS_PER_YEAR);
  const month = (total % MONTHS_PER_YEAR) + 1;
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/** Whether a request is the page's read of a report. */
function isReportRequest(url: URL): boolean {
  return isApiUrl(url) && url.pathname.startsWith(REPORTS_API_PATH);
}

/**
 * The admin's reports page `/admin/reports`: its three fields, «Побудувати», the report's table and
 * its download, the states around them. The period is chosen in the calendar as a person does,
 * from days of the browser's own calendar.
 */
export class AdminReportsPage {
  readonly heading: Locator;
  readonly type: Locator;
  readonly hotel: Locator;
  readonly period: Locator;
  readonly build: Locator;
  readonly download: Locator;
  readonly table: Locator;
  readonly beforeTitle: Locator;
  readonly noDataTitle: Locator;
  readonly noDataHint: Locator;
  readonly errorState: Locator;
  readonly retry: Locator;
  readonly main: Locator;
  private readonly choices: ChoicesPage;

  constructor(private readonly page: Page) {
    this.choices = new ChoicesPage(page);
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 1, name: REPORTS_TEXT.heading });
    this.type = this.main.getByRole('combobox', { name: REPORTS_TEXT.typeLabel });
    this.hotel = this.main.getByRole('combobox', { name: REPORTS_TEXT.hotelLabel });
    this.period = this.main.getByRole('textbox', { name: REPORTS_TEXT.periodLabel });
    this.build = this.main.getByRole('button', { name: REPORTS_TEXT.build, exact: true });
    this.download = this.main.getByRole('button', { name: REPORTS_TEXT.download });
    this.table = this.main.getByRole('table');
    this.beforeTitle = this.main.getByRole('heading', { name: REPORTS_TEXT.beforeTitle });
    this.noDataTitle = this.main.getByRole('heading', { name: REPORTS_TEXT.noDataTitle });
    this.noDataHint = this.main.getByText(REPORTS_TEXT.noDataHint);
    this.errorState = this.main.getByRole('alert').filter({ hasText: REPORTS_TEXT.errorTitle });
    this.retry = this.errorState.getByRole('button', { name: REPORTS_TEXT.retry });
  }

  /** Puts a new user of the role into the browser and opens the page; the user's own area may be what opens. */
  async openAs(visit: BrowserVisit, role: AccountRole): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, role);
    await this.page.goto(ShellRoute.AdminReports);
  }

  /** Opens the page (the browser already holds an admin's session) and waits for its head. */
  async open(): Promise<void> {
    await this.page.goto(ShellRoute.AdminReports);
    await expect(this.heading).toBeVisible();
  }

  /** Puts the session of an admin the test made into the browser and opens the page. */
  async openWith(session: Session): Promise<void> {
    await createBrowserSession(this.page, session);
    await this.open();
  }

  /** Puts a new admin into the browser and opens the page. */
  async openAsAdmin(visit: BrowserVisit): Promise<void> {
    await this.openAs(visit, AccountRole.Admin);
    await expect(this.heading).toBeVisible();
  }

  /**
   * Makes a hotel with a past stay, puts a new admin into the browser, opens the page and reads
   * the period that holds the stay: what a test needs to build the hotel's report.
   */
  async openWithStayedHotel(
    visit: BrowserVisit & { admin: Caller }
  ): Promise<{ hotel: string; period: { from: string; to: string } }> {
    const { hotel } = await createStayedHotel(visit.admin, visit.made);
    await this.openAsAdmin(visit);
    const period = await this.readPeriodDays(...REPORT_PERIOD_DAYS);
    return { hotel: hotel.name, period };
  }

  /** Makes a hotel with a past stay, opens the page as a new admin and builds the hotels report of that hotel; returns the hotel's name. */
  async buildStayedHotelsReport(visit: BrowserVisit & { admin: Caller }): Promise<string> {
    const { hotel, period } = await this.openWithStayedHotel(visit);
    await this.buildReport({ type: REPORTS_TEXT.typeHotels, hotel, period });
    return hotel;
  }

  /** Chooses the type of the report from its list. */
  async chooseType(word: string): Promise<void> {
    await this.type.click();
    await this.page.getByRole('option', { name: word, exact: true }).click();
    await expect(this.type).toContainText(word);
  }

  /** Chooses a hotel by its name from the hotel list. */
  async chooseHotel(name: string): Promise<void> {
    await this.hotel.click();
    await this.page.getByRole('option', { name, exact: true }).click();
    await expect(this.hotel).toContainText(name);
  }

  /** Moves a calendar from the month of one ISO day to the month of another, a month at a time. */
  private async showMonthOf(panel: Locator, from: string, to: string): Promise<void> {
    const steps = countMonths(to) - countMonths(from);
    const button = steps < 0 ? DATE_PREVIOUS_MONTH : DATE_NEXT_MONTH;
    const title = this.choices.locateMonthTitle(panel);
    for (let done = 0; done < Math.abs(steps); done++) {
      const before = await title.textContent();
      await panel.getByRole('button', { name: button }).click();
      await expect(title).not.toHaveText(before ?? '');
    }
  }

  /** The cell of a day of the month the calendar shows (a day of the months around it is not one). */
  locateDayOfMonth(panel: Locator, day: number): Locator {
    return this.choices.locateDay(panel, day);
  }

  /** The cell of the day of the month the calendar shows for an ISO day. */
  locateDay(panel: Locator, isoDay: string): Locator {
    return this.locateDayOfMonth(panel, Number(isoDay.slice(ISO_MONTH_END + 1)));
  }

  /** Presses a day of the open calendar with a real click, as a person does. */
  private async chooseDay(panel: Locator, isoDay: string): Promise<void> {
    await this.locateDay(panel, isoDay).click();
  }

  /** The open calendar of the period field. */
  private locateCalendar(): Locator {
    return this.page.getByRole('dialog').filter({ has: this.page.getByRole('grid') });
  }

  /** Opens the calendar of the period field and shows the month before the one it opens on. */
  async openCalendarAtPreviousMonth(): Promise<Locator> {
    const panel = await this.openCalendar();
    const today = await readBrowserIsoDayAfter(this.page, 0);
    await this.showMonthOf(panel, today, addMonths(today, -1));
    return panel;
  }

  /** Opens the calendar of the period field, which shows the current month. */
  async openCalendar(): Promise<Locator> {
    await this.period.click();
    const panel = this.locateCalendar();
    await expect(panel).toBeVisible();
    return panel;
  }

  /** Shows the next month of an open calendar. */
  async showNextMonth(panel: Locator): Promise<void> {
    await this.choices.showNextMonth(panel);
  }

  /** Asserts the cell of the open calendar for the ISO date is shown and cannot be chosen. */
  async expectDayDisabled(isoDate: string): Promise<void> {
    const [year, , day] = isoDate.split('-').map(Number);
    const month = readMonthName(isoDate, PRODUCT_CONFIG.identity.locale);
    await expect(
      this.locateCalendar()
        .getByRole('gridcell', {
          name: new RegExp(`, ${month} ${day}, ${year}$`, 'i'),
          disabled: true,
        })
        .first()
    ).toBeVisible();
  }

  /** Opens the calendar, presses the first and the last day of the period (ISO days up to today) and Apply. */
  async choosePeriod(period: { from: string; to: string }): Promise<void> {
    const today = await readBrowserIsoDayAfter(this.page, 0);
    const panel = await this.openCalendar();
    await this.showMonthOf(panel, today, period.from);
    await this.chooseDay(panel, period.from);
    await this.showMonthOf(panel, period.from, period.to);
    await this.chooseDay(panel, period.to);
    await panel.getByRole('button', { name: DATE_APPLY }).click();
    await expect(panel).toBeHidden();
  }

  /** The days `from` and `to` after today by the browser's calendar, as the ISO days the period is chosen by. */
  async readPeriodDays(fromToday: number, toToday: number): Promise<{ from: string; to: string }> {
    return {
      from: await readBrowserIsoDayAfter(this.page, fromToday),
      to: await readBrowserIsoDayAfter(this.page, toToday),
    };
  }

  /** Chooses the type, the hotel (all of them when none is named) and the period, presses «Побудувати». */
  async buildReport(choice: {
    type?: string;
    hotel?: string;
    period: { from: string; to: string };
  }): Promise<void> {
    if (choice.type !== undefined) await this.chooseType(choice.type);
    if (choice.hotel !== undefined) await this.chooseHotel(choice.hotel);
    await this.choosePeriod(choice.period);
    await this.build.click();
  }

  /** Puts a new admin into the browser, opens the page and builds the report for days counted from today; returns the period as ISO days. */
  async openAndBuildReport(
    visit: BrowserVisit,
    choice: { type?: string; hotel?: string; days: [number, number] }
  ): Promise<{ from: string; to: string }> {
    await this.openAsAdmin(visit);
    const period = await this.readPeriodDays(...choice.days);
    await this.buildReport({ ...choice, period });
    return period;
  }

  /** Puts a new admin into the browser and builds the hotels report of one hotel for the days of the stay `createStayedHotel` made. */
  async openAndBuildHotelsReport(visit: BrowserVisit, hotelName: string): Promise<void> {
    await this.openAndBuildReport(visit, {
      type: REPORTS_TEXT.typeHotels,
      hotel: hotelName,
      days: REPORT_PERIOD_DAYS,
    });
  }

  /** Puts a new admin into the browser and builds the report of a type for one hotel in a period long before anything happened: it is empty. */
  async openAndBuildEmptyReport(
    visit: BrowserVisit,
    choice: { type: string; hotel: string }
  ): Promise<void> {
    await this.openAndBuildReport(visit, { ...choice, days: REPORT_EMPTY_PERIOD_DAYS });
  }

  /** Asserts the table's column headers, in order. */
  async expectColumns(names: readonly string[]): Promise<void> {
    await expect(this.table.getByRole('columnheader')).toHaveText([...names]);
  }

  /** Asserts how many rows the table has below its header. */
  async expectRowCount(count: number): Promise<void> {
    await expect(this.table.getByRole('rowheader')).toHaveCount(count);
  }

  /** Asserts the cells of the row named `name`, after its name, in the order of the columns. */
  async expectRowCells(name: string, cells: readonly string[]): Promise<void> {
    await expect(this.locateRow(name).getByRole('cell')).toHaveText([...cells]);
  }

  /** The row of the table that names `name` in its first cell. */
  locateRow(name: string): Locator {
    return this.table
      .getByRole('row')
      .filter({ has: this.page.getByRole('rowheader', { name, exact: true }) });
  }

  /** The texts of a row, the name first and then the cells in the order of the columns. */
  async readRow(row: Locator): Promise<string[]> {
    const name = await row.getByRole('rowheader').innerText();
    const cells = await row.getByRole('cell').allInnerTexts();
    return [name, ...cells].map(normalizeSpaces);
  }

  /** The rows of the table below its header. */
  locateBodyRows(): Locator {
    return this.table.getByRole('row').filter({ has: this.page.getByRole('rowheader') });
  }

  /** The rows of the table below its header, each as `readRow` reads it. */
  async readBodyRows(): Promise<string[][]> {
    const texts: string[][] = [];
    for (const row of await this.locateBodyRows().all()) texts.push(await this.readRow(row));
    return texts;
  }

  /** The texts of the column headers, in order. */
  async readColumns(): Promise<string[]> {
    return (await this.table.getByRole('columnheader').allInnerTexts()).map(normalizeSpaces);
  }

  /** The table's rows as the cells' texts as the page shows them: the header first, then every row. */
  async readRows(): Promise<string[][]> {
    const rows: string[][] = [];
    for (const row of await this.table.getByRole('row').all())
      rows.push([
        ...(await row.getByRole('columnheader').allInnerTexts()).map(text => text.trim()),
        ...(await row.getByRole('rowheader').allInnerTexts()).map(text => text.trim()),
        ...(await row.getByRole('cell').allInnerTexts()).map(text => text.trim()),
      ]);
    return rows;
  }

  /** Asserts the headings of the page's main part: one `h1` first, and no level skipped while descending. */
  async expectHeadingsInOrder(): Promise<void> {
    const levels = await this.main
      .getByRole('heading')
      .evaluateAll(headings => headings.map(heading => Number(heading.tagName.slice(1))));
    expect(levels[0]).toBe(1);
    expect(levels.filter(level => level === 1)).toHaveLength(1);
    levels.forEach((level, index) => {
      const previous = levels[index - 1];
      if (previous !== undefined) expect(level - previous).toBeLessThanOrEqual(1);
    });
  }

  /** Asserts the period field shows the error: the field itself is described by it (`aria-describedby`), not a message elsewhere on the page. */
  async expectPeriodError(text: string): Promise<void> {
    await expect(this.period).toHaveAccessibleDescription(text);
  }

  /** Asserts the period field is not described by the error. */
  async expectNoPeriodError(text: string): Promise<void> {
    await expect(this.period).not.toHaveAccessibleDescription(text);
  }

  /** Answers the next read of a report with a failure (the ones after it are the API's). */
  async failNextReportRequest(): Promise<void> {
    await this.page.route(
      isReportRequest,
      route =>
        route.fulfill({
          status: REPORT_FAILURE_STATUS,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Internal Server Error', status: REPORT_FAILURE_STATUS }),
        }),
      { times: 1 }
    );
  }

  /** Answers the next read of a report with a 422 that blames one field with the server's own words. */
  async failNextReportRequestOnField(problem: { field: string; message: string }): Promise<void> {
    await this.page.route(
      isReportRequest,
      route =>
        route.fulfill({
          status: HttpStatus.Unprocessable,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            title: 'Unprocessable Content',
            status: HttpStatus.Unprocessable,
            errors: [problem],
          }),
        }),
      { times: 1 }
    );
  }

  /** Holds the next read of a report until the returned function is called. */
  async holdNextReportRequest(): Promise<() => void> {
    let release: () => void = () => undefined;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    await this.page.route(
      isReportRequest,
      async route => {
        await gate;
        await route.fallback();
      },
      { times: 1 }
    );
    return release;
  }

  /** Presses the download and returns the file the browser saves. */
  async saveDownload(): Promise<Download> {
    const saved = this.page.waitForEvent('download');
    await this.download.click();
    return saved;
  }

  /** The text of the file a download saved. */
  async readDownloadText(download: Download): Promise<string> {
    const path = await download.path();
    return readFile(path, 'utf8');
  }

  /** Presses the download and returns the lines of the CSV file the browser saved (without its byte order mark). */
  async saveCsv(): Promise<string[]> {
    const text = await this.readDownloadText(await this.saveDownload());
    return text
      .replace(String.fromCodePoint(BYTE_ORDER_MARK_CODE), '')
      .split(/\r?\n/)
      .filter(Boolean);
  }
}
