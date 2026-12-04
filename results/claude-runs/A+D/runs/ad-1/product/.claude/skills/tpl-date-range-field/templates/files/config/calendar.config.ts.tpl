/** The calendar of the stay's dates. */
export const CALENDAR_CONFIG = {
  /** Monday first, as Ukrainian calendars are. */
  firstDayOfWeek: 1,
  /** Milliseconds of a day between two UTC midnights. */
  dayMs: 86_400_000,
} as const;
