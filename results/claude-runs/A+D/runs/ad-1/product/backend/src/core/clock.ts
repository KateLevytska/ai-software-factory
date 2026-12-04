// Business time (BE-DATA-05): the only place that reads the wall clock.

export interface Clock {
  /** The business "now": bookings, stays, notifications. Tests and QA may pin it. */
  getNow(): Date;
  /** The real time: sessions, codes and the sign-in lockout never move with a pinned clock. */
  getWallNow(): Date;
  /** Today's calendar date (YYYY-MM-DD) in the given IANA time zone. */
  getToday(zone: string): string;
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

/** Reads the real time. */
const readWallTime = (): Date => new Date();

/**
 * A clock whose business time can be pinned (QA's `PUT /test/clock`, the tests' fixed day); the
 * wall time keeps running unless the tests give their own.
 */
export class SettableClock implements Clock {
  private pinned: Date | null = null;
  private readonly readWall: () => Date;

  constructor(readWall: () => Date = readWallTime) {
    this.readWall = readWall;
  }

  setPinned(at: Date | null): void {
    this.pinned = at;
  }

  getNow(): Date {
    return this.pinned ?? this.readWall();
  }

  getWallNow(): Date {
    return this.readWall();
  }

  getToday(zone: string): string {
    return getTodayIn(zone, this.getNow());
  }
}

/** A clock pinned at a moment (tests): business and wall time both stand still. */
export function createFixedClock(at: Date): SettableClock {
  const clock = new SettableClock(() => at);
  clock.setPinned(at);
  return clock;
}
