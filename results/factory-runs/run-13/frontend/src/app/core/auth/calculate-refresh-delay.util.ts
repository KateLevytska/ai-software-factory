/** Milliseconds from now until the access token is to be refreshed: `beforeMs` before it expires, at once when that is past. */
export function calculateRefreshDelay(expiresAt: string, nowMs: number, beforeMs: number): number {
  return Math.max(0, Date.parse(expiresAt) - nowMs - beforeMs);
}
