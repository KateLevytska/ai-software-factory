/** One item per star of a hotel, for drawing its stars with @for. */
export function listStars(stars: number): number[] {
  return Array.from({ length: stars }, (_, star) => star);
}
