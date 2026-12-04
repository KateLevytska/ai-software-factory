import { RATING_KEY_MOVES } from '../models/rating-key.constants';
import type { RatingLimits } from '../models/rating-limits.model';

const MOVES = new Map(Object.entries(RATING_KEY_MOVES));

/**
 * The rating a key of a radio group leads to: the arrows step by one and stop at the ends (the
 * keyboard of a radio group), Home and End jump to the first and the last. A key that does not move
 * it returns null. `current` is 0 while nothing is chosen.
 */
export function findRatingAfterKey(
  key: string,
  current: number,
  limits: RatingLimits
): number | null {
  return MOVES.get(key)?.(current, limits) ?? null;
}
