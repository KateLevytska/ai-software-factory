import { describe, it, expect } from 'vitest';
import { parseRoomsBuckets } from './parse-rooms-buckets.util';

describe('parseRoomsBuckets', () => {
  it('F-21 AC-3: reads the least and the most count and the bucket that means «and more» @BKG-RES-001', () => {
    expect(parseRoomsBuckets(['1', '2', '3+'])).toEqual({ min: 1, max: 3, plusFrom: 3 });
  });

  it('F-21 AC-3: a list with no plus has no «and more» @BKG-RES-001', () => {
    expect(parseRoomsBuckets(['1', '2'])).toEqual({ min: 1, max: 2, plusFrom: undefined });
  });
});
