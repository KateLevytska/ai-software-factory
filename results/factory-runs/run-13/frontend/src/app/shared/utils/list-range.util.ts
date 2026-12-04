/** The whole numbers from `from` to `to`, both included: the stars of a rating, the cells of a meter. */
export function listRange(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, offset) => from + offset);
}
