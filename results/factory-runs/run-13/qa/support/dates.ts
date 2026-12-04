import type { Page } from '@playwright/test';

/** Today as the browser reads it: the day of the month and the month's name in the product's locale. */
export interface BrowserToday {
  readonly day: number;
  readonly month: string;
}

/** Today by the browser's own clock, the one a calendar in the page marks its past days by. */
export async function readBrowserToday(page: Page, locale: string): Promise<BrowserToday> {
  return page.evaluate(pageLocale => {
    const now = new Date();
    return {
      day: now.getDate(),
      month: new Intl.DateTimeFormat(pageLocale, { month: 'long' }).format(now),
    };
  }, locale);
}

/** The calendar year now, as the browser and this machine read it (the footer's copyright year). */
export function readCurrentYear(): number {
  return new Date().getFullYear();
}

const MS_PER_SECOND = 1000;

/** Whole seconds from now (the real clock) to an ISO 8601 instant; negative when it is past. */
export function readSecondsUntil(instant: string): number {
  return Math.round((Date.parse(instant) - Date.now()) / MS_PER_SECOND);
}

/** Now by the real clock, as an ISO 8601 instant: the base a test fixes the product's clock at. */
export function readNowInstant(): string {
  return new Date().toISOString();
}

/** An ISO 8601 instant moved by whole seconds (later when positive). */
export function buildInstantAfterSeconds(instant: string, seconds: number): string {
  return new Date(Date.parse(instant) + seconds * MS_PER_SECOND).toISOString();
}

/** The ISO 8601 instant this many seconds from now (the real clock). */
export function buildInstantIn(seconds: number): string {
  return new Date(Date.now() + seconds * MS_PER_SECOND).toISOString();
}

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MS_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE * MS_PER_SECOND;
const ISO_DATE_LENGTH = 10;

/** A stay as the API takes it: the check-in and the check-out day, `YYYY-MM-DD`. */
export interface Stay {
  checkIn: string;
  checkOut: string;
}

/** What `buildStay` needs: the hotel's zone (its "today" is the zone's), the days from today to check-in and the nights. */
export interface StayOptions {
  timeZone: string;
  fromToday: number;
  nights: number;
}

/** A calendar day (`YYYY-MM-DD`) moved by whole days (earlier when negative). */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY)
    .toISOString()
    .slice(0, ISO_DATE_LENGTH);
}

/** The calendar day it is now in a time zone (`YYYY-MM-DD`): the hotel's today, never this machine's (BKG-INV-004). */
export function readTodayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** A stay that starts `fromToday` days after today in the hotel's zone and lasts `nights` nights. */
export function buildStay(options: StayOptions): Stay {
  const checkIn = addDays(readTodayIn(options.timeZone), options.fromToday);
  return { checkIn, checkOut: addDays(checkIn, options.nights) };
}

/** A day and a time on the wall clock of a zone. */
export interface LocalMoment {
  date: string;
  time: string;
}

/** The day and the time (`HH:MM`) it is in a zone `minutes` from now (the real clock; earlier when negative). */
export function readLocalMoment(timeZone: string, minutes: number): LocalMoment {
  const instant = new Date(Date.now() + minutes * SECONDS_PER_MINUTE * MS_PER_SECOND);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const read = (type: string): string => parts.find(part => part.type === type)?.value ?? '';
  return {
    date: `${read('year')}-${read('month')}-${read('day')}`,
    time: `${read('hour')}:${read('minute')}`,
  };
}

/** Check-in values that are not a calendar day: wrong month and day, another order, a word, nothing. */
export function buildMalformedDates(): string[] {
  const year = readCurrentYear();
  return [`${year}-13-45`, `12/12/${year}`, 'tomorrow', ''];
}

/** The ISO 8601 instant of a local date and time (HH:MM:SS) in a fixed UTC offset (+14:00, -10:00). */
export function buildLocalInstant(date: string, time: string, offset: string): string {
  return new Date(`${date}T${time}${offset}`).toISOString();
}

/** The ISO 8601 instant `days` whole days before now (the real clock): when an old booking was made. */
export function buildInstantDaysAgo(days: number): string {
  return new Date(Date.now() - days * MS_PER_DAY).toISOString();
}

/** A stay that starts on the first day of next month: the day it ends on and how many months after the start that day lies. */
export interface NextMonthStay {
  readonly startDay: number;
  readonly endDay: number;
  readonly monthsAfterStart: number;
}

const FIRST_DAY_OF_MONTH = 1;
export const MONTHS_PER_YEAR = 12;

/** The stay of `nights` nights from the first day of next month (no day of next month is past, so a calendar can press all of it). */
export function buildStayFromNextMonth(nights: number): NextMonthStay {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + 1, FIRST_DAY_OF_MONTH);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + nights);
  return {
    startDay: start.getDate(),
    endDay: end.getDate(),
    monthsAfterStart:
      (end.getFullYear() - start.getFullYear()) * MONTHS_PER_YEAR +
      end.getMonth() -
      start.getMonth(),
  };
}

/** A day as a calendar's cell names it after its weekday: «Грудень 4, 2027» (the month alone, the day and the year). */
export function buildCalendarDayName(day: string, locale: string): string {
  const moment = new Date(`${day}T00:00:00Z`);
  const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(moment);
  return `${month} ${moment.getUTCDate()}, ${moment.getUTCFullYear()}`;
}

/** The calendar parts of an ISO date: its day of the month and its year. */
export interface DayOfDate {
  readonly day: number;
  readonly year: number;
}

/** The day of the month and the year of an ISO date (`YYYY-MM-DD`), as a calendar names its cells. */
export function readDayOfDate(date: string): DayOfDate {
  const moment = new Date(`${date}T00:00:00Z`);
  return { day: moment.getUTCDate(), year: moment.getUTCFullYear() };
}

/** The name of an ISO date's month in a locale, as a calendar's header writes it alone: «грудень». */
export function readMonthName(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

/** An ISO date as a card writes it in the product's language: «12 груд.» (day and short month). */
export function formatShortDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** The word of a count in the product's language: the form `forms` names for the count's plural category. */
export function pickPluralForm(
  count: number,
  locale: string,
  forms: Partial<Record<Intl.LDMLPluralRule, string>>
): string {
  const category = new Intl.PluralRules(locale).select(count);
  return forms[category] ?? forms.other ?? '';
}

/** The stay of `nights` nights from the first day of next month, as `YYYY-MM-DD` dates: what a calendar that pressed those days puts in the address. */
export function buildIsoStayFromNextMonth(nights: number): Stay {
  const now = new Date();
  const start = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, FIRST_DAY_OF_MONTH));
  const checkIn = start.toISOString().slice(0, ISO_DATE_LENGTH);
  return { checkIn, checkOut: addDays(checkIn, nights) };
}

/** What the browser writes for the stay of `nights` nights from the first day of next month in the product's locale (the dates field's value). */
export async function readFormattedStayFromNextMonth(
  page: Page,
  options: { locale: string; nights: number }
): Promise<string> {
  return page.evaluate(({ locale, nights }) => {
    const now = new Date();
    const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 1 + nights);
    return `${format.format(first)} – ${format.format(last)}`;
  }, options);
}

/** A day by the browser's calendar: the months after the current one it lies in and its day of the month. */
export interface BrowserDay {
  readonly monthsAhead: number;
  readonly day: number;
}

/** The day `days` after today by the browser's own clock, as a calendar shows it. */
export async function readBrowserDayAfter(page: Page, days: number): Promise<BrowserDay> {
  return page.evaluate(
    ({ ahead, perYear }) => {
      const now = new Date();
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
      const years = day.getFullYear() - now.getFullYear();
      const months = years * perYear + day.getMonth() - now.getMonth();
      return { monthsAhead: months, day: day.getDate() };
    },
    { ahead: days, perYear: MONTHS_PER_YEAR }
  );
}

/** The calendar day `days` after today by the browser's own clock, as `YYYY-MM-DD` (what the client counts the booking window from). */
export async function readBrowserIsoDayAfter(page: Page, days: number): Promise<string> {
  return page.evaluate(ahead => {
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
    const month = String(day.getMonth() + 1).padStart(2, '0');
    return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`;
  }, days);
}

/** The time zone of the machine the browser runs on: the zone whose "today" a calendar in the page marks its past days by. */
export function readBrowserZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** A calendar day (`YYYY-MM-DD`) as the page writes it in the product's locale, e.g. «22 груд. 2026 р.»: the expected text of a date the page shows. */
export async function readFormattedDay(
  page: Page,
  isoDate: string,
  locale: string
): Promise<string> {
  return page.evaluate(
    ({ value, where }) =>
      new Intl.DateTimeFormat(where, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${value}T00:00:00Z`)),
    { value: isoDate, where: locale }
  );
}

/** The day of an instant as a table writes it in the product's language and the browser's zone: «02.12.2026». */
export function formatListedDate(instant: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(instant));
}
