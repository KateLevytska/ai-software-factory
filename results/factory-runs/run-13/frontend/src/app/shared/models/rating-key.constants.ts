import { RatingKey } from './rating-key.enum';
import type { RatingLimits } from './rating-limits.model';

const buildMove =
  (delta: number) =>
  (current: number, { min, max }: RatingLimits): number =>
    Math.min(max, Math.max(min, current + delta));

/** Where each key of a radio group leads from the chosen star: the arrows by one, Home and End to the ends. */
export const RATING_KEY_MOVES: Record<
  RatingKey,
  (current: number, limits: RatingLimits) => number
> = {
  [RatingKey.Next]: buildMove(1),
  [RatingKey.NextAlt]: buildMove(1),
  [RatingKey.Previous]: buildMove(-1),
  [RatingKey.PreviousAlt]: buildMove(-1),
  [RatingKey.First]: (_current, { min }) => min,
  [RatingKey.Last]: (_current, { max }) => max,
};
