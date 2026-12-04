// A clock a test moves: sessions, tokens and the sign-in lock run on the real instant, and a test never
// waits for it (BE-TEST-06) — it moves the instant the app reads.
import { getTodayIn, type Clock } from '../../src/core/clock.ts';

const MS_PER_MINUTE = 60_000;

export interface MovableClock extends Clock {
  addMinutes(minutes: number): void;
}

export function createMovableClock(start: Date): MovableClock {
  let now = start;
  return {
    today: zone => getTodayIn(zone, now),
    now: () => now,
    realNow: () => now,
    addMinutes(minutes) {
      now = new Date(now.getTime() + minutes * MS_PER_MINUTE);
    },
  };
}
