/** A month of the calendar; the month counted from 0, as a `Date` counts it. */
export interface CalendarMonth {
  readonly month: number;
  readonly year: number;
}

/** The first and the last day that can be chosen (DEF-UI-13); none when open. */
export interface CalendarLimits {
  readonly minDate: Date | null;
  readonly maxDate: Date | null;
}

/** A day as the time of its midnight, so days compare whatever their time. */
function toDayTime(day: Date): number {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
}

/**
 * The day of a calendar month where the keyboard enters it (the one day with `tabindex="0"`, the rest
 * are reached by the arrow keys): the chosen check-in when it lies in the month and can be chosen,
 * else the first day that can be chosen; 0 when the month has none.
 */
export function findEntryDay(
  start: Date | null | undefined,
  { month, year }: CalendarMonth,
  { minDate, maxDate }: CalendarLimits
): number {
  const first = new Date(year, month, 1).getTime();
  const last = new Date(year, month + 1, 0).getTime();
  const earliest = Math.max(first, minDate ? toDayTime(minDate) : first);
  const latest = Math.min(last, maxDate ? toDayTime(maxDate) : last);
  if (earliest > latest) return 0;
  const chosen = start ? toDayTime(start) : null;
  const entry = chosen !== null && chosen >= earliest && chosen <= latest ? chosen : earliest;
  return new Date(entry).getDate();
}
