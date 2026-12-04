import type { RoomsLimits } from '../models/rooms.model';

const PLUS = '+';

/** The counts of rooms the search offers from `domain.stay.roomsBuckets` (`['1', '2', '3+']`): the least, the most, and the one that means «and more». */
export function parseRoomsBuckets(buckets: readonly string[]): RoomsLimits {
  const counts = buckets.map(bucket => Number(bucket.replace(PLUS, '')));
  const plus = buckets.find(bucket => bucket.endsWith(PLUS));
  return {
    min: Math.min(...counts),
    max: Math.max(...counts),
    plusFrom: plus === undefined ? undefined : Number(plus.replace(PLUS, '')),
  };
}
