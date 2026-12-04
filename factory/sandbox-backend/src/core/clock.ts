// Business time (BE-DATA-05): the only place that reads the wall clock.

export interface Clock {
  /** Today's calendar date (YYYY-MM-DD) in the given IANA time zone. */
  today(zone: string): string;
}

/** The calendar date of an instant in a time zone (BKG-INV-004). */
export function getTodayIn(zone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}

export const systemClock: Clock = {
  today: zone => getTodayIn(zone, new Date()),
};

/** A clock that always returns the same date (tests). */
export function createFixedClock(today: string): Clock {
  return { today: () => today };
}
