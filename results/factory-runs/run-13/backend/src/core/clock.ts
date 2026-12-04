// Business time (BE-DATA-05): the only place that reads the wall clock.

export interface Clock {
  /** Today's calendar date (YYYY-MM-DD) in the given IANA time zone. */
  today(zone: string): string;
  /** The product's now: dates, states, windows and codes run on it; a test may set it (`SettableClock`). */
  now(): Date;
  /** The real instant: sessions, the sign-in lockout and the worker's retries run on it, whatever `now` says. */
  realNow(): Date;
}

/** A clock whose `now` a test sets and gives back (`PUT` and `DELETE /test/clock`). */
export interface SettableClock extends Clock {
  setNow(at: Date): void;
  /** Gives `now` back to the clock this one wraps. */
  reset(): void;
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

/** The clock time (HH:MM, 24 hours) of an instant in a time zone (BKG-INV-004). */
export function getClockTimeIn(zone: string, at: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

export const systemClock: Clock = {
  today: zone => getTodayIn(zone, new Date()),
  now: () => new Date(),
  realNow: () => new Date(),
};

/** A clock that always returns the same date and, unless told otherwise, noon of it (tests). */
export function createFixedClock(today: string, instant?: Date): Clock {
  const at = instant ?? new Date(`${today}T12:00:00Z`);
  return { today: () => today, now: () => at, realNow: () => at };
}

/**
 * The clock the app runs on: the base clock until a test sets a `now`. Only `today` and `now` follow
 * the chosen instant; `realNow` stays the base clock's, so a session made before it still works (B-03 AC-2).
 */
export function createSettableClock(base: Clock): SettableClock {
  let chosen: Date | undefined;
  return {
    today: zone => (chosen ? getTodayIn(zone, chosen) : base.today(zone)),
    now: () => chosen ?? base.now(),
    realNow: () => base.realNow(),
    setNow(at) {
      chosen = at;
    },
    reset() {
      chosen = undefined;
    },
  };
}
