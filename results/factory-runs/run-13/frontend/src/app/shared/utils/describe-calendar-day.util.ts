import { toIsoDate } from './to-iso-date.util';

/** A day of the calendar as the library hands it over. */
export interface CalendarDayMeta {
  readonly day: number;
  /** Counted from 0, as a `Date` counts it. */
  readonly month: number;
  readonly year: number;
}

/** What a range calendar's day shows of its state: the attributes the template's day styles read. */
export interface CalendarDayAttributes {
  readonly 'aria-selected': string | null;
  readonly 'aria-disabled': string | null;
  readonly 'data-in-range': string | null;
}

/**
 * The state of one day of a range calendar, as the design draws it: the chosen ends are selected, the
 * days between them are in the range, a day that can never be chosen is disabled (struck through).
 * The library marks every day of the range selected; the design tells the ends from the days between.
 */
export function describeCalendarDay(
  range: readonly (Date | null)[] | null,
  meta: CalendarDayMeta,
  selectable: boolean
): CalendarDayAttributes {
  const [start, end] = range ?? [];
  const day = toIsoDate(new Date(meta.year, meta.month, meta.day));
  const isEnd = [start, end].some(chosen => chosen && toIsoDate(chosen) === day);
  const isBetween = !!start && !!end && toIsoDate(start) < day && day < toIsoDate(end);
  return {
    'aria-selected': isEnd ? 'true' : null,
    'aria-disabled': selectable ? null : 'true',
    'data-in-range': isBetween ? '' : null,
  };
}
