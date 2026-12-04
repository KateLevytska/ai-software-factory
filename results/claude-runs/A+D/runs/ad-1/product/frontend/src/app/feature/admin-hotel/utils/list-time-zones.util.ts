/**
 * The time zones the browser knows, as the zone select's choices (BKG-RES-003): the record's own
 * zone is kept even when the browser names it otherwise (Europe/Kiev and Europe/Kyiv).
 */
export function listTimeZones(known: readonly string[], kept: string): string[] {
  return kept && !known.includes(kept) ? [kept, ...known] : [...known];
}
