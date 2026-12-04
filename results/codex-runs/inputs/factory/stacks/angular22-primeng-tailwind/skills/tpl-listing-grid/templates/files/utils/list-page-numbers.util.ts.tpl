/**
 * The pages a pager shows (0-based): at most `shown` of them, a window around the current page
 * that slides to the first and last pages instead of leaving gaps.
 */
export function listPageNumbers(current: number, count: number, shown: number): number[] {
  const size = Math.min(shown, count);
  const first = Math.min(Math.max(current - Math.floor(size / 2), 0), count - size);
  return Array.from({ length: size }, (_, offset) => first + offset);
}
