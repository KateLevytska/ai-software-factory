import type { Translation } from 'primeng/api';
import { CALENDAR_CONFIG } from '../config/calendar.config';
import { CALENDAR_TEXT } from '../models/calendar.constants';

const { year, midMonthDay, sundayMonth, sunday, monthsInYear, daysInWeek } =
  CALENDAR_CONFIG.nameSamples;
const MONTHS = Array.from(
  { length: monthsInYear },
  (_unused, month) => new Date(year, month, midMonthDay)
);
/** A week from a Sunday, the library's order of the names. */
const WEEKDAYS = Array.from(
  { length: daysInWeek },
  (_unused, day) => new Date(year, sundayMonth, sunday + day)
);

function toCapitalized(word: string): string {
  return word.charAt(0).toLocaleUpperCase() + word.slice(1);
}

function formatAll(
  days: readonly Date[],
  locale: string,
  options: Intl.DateTimeFormatOptions
): string[] {
  const format = new Intl.DateTimeFormat(locale, options);
  return days.map(day => toCapitalized(format.format(day)));
}

/** The names the calendar shows — weekdays and months — in the language of the locale (the library's own are English), Monday first. */
export function buildCalendarTranslation(locale: string): Translation {
  return {
    firstDayOfWeek: CALENDAR_CONFIG.firstDayOfWeek,
    dayNames: formatAll(WEEKDAYS, locale, { weekday: 'long' }),
    dayNamesShort: formatAll(WEEKDAYS, locale, { weekday: 'short' }),
    dayNamesMin: formatAll(WEEKDAYS, locale, { weekday: 'short' }),
    monthNames: formatAll(MONTHS, locale, { month: 'long' }),
    monthNamesShort: formatAll(MONTHS, locale, { month: 'short' }),
    prevMonth: CALENDAR_TEXT.previousMonth,
    nextMonth: CALENDAR_TEXT.nextMonth,
  };
}
