// When the provider's limit resets (run-11: "You've hit your limit · resets 10:50pm" stopped seven
// runs at 22:40; the Factory waited for a person to press Start). An autonomous run resumes itself.
const RESET_AT = /resets\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i;
const HOURS_PER_HALF_DAY = 12;
const MS_PER_MINUTE = 60_000;
/** A minute after the reset: the provider counts from the reset itself. */
const AFTER_RESET_MS = MS_PER_MINUTE;
const DAY_MS = 86_400_000;

/**
 * The moment the Factory may start again, from the provider's refusal (its local clock, as the
 * message gives it); null when the refusal names no time.
 */
export function findLimitReset(reason: string, now: Date): Date | null {
  const match = RESET_AT.exec(reason);
  if (!match) return null;
  const hour = Number(match[1]) % HOURS_PER_HALF_DAY;
  const pm = match[3]?.toLowerCase() === 'pm';
  const reset = new Date(now);
  reset.setHours(pm ? hour + HOURS_PER_HALF_DAY : hour, Number(match[2] ?? 0), 0, 0);
  if (reset.getTime() <= now.getTime()) reset.setTime(reset.getTime() + DAY_MS);
  return new Date(reset.getTime() + AFTER_RESET_MS);
}
