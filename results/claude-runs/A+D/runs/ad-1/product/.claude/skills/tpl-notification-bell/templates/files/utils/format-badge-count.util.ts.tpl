/** The badge of a count: nothing at 0, the number up to `max`, then "max+". */
export function formatBadgeCount(count: number, max: number): string | null {
  if (count <= 0) return null;
  return count > max ? `${max}+` : String(count);
}
