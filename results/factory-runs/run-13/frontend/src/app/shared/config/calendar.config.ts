/** The calendar of the stay's dates. */
export const CALENDAR_CONFIG = {
  /** Monday first, as Ukrainian calendars are. */
  firstDayOfWeek: 1,
  /** Milliseconds of a day between two UTC midnights. */
  dayMs: 86_400_000,
  /** Days whose names the calendar's weekdays and months are read from (the weekday of 6 December 2026 is a Sunday). */
  nameSamples: {
    year: 2026,
    midMonthDay: 10,
    sundayMonth: 11,
    sunday: 6,
    monthsInYear: 12,
    daysInWeek: 7,
  },
} as const;
