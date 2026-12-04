import { describe, it, expect } from 'vitest';
import { formatRoomsBucket } from './format-rooms-bucket.util';

describe('formatRoomsBucket', () => {
  it('F-21 AC-3: writes the count, and «3+» from the count that means «and more» @BKG-RES-001', () => {
    expect(formatRoomsBucket(2, 3)).toBe('2');
    expect(formatRoomsBucket(3, 3)).toBe('3+');
    expect(formatRoomsBucket(3, undefined)).toBe('3');
  });
});
