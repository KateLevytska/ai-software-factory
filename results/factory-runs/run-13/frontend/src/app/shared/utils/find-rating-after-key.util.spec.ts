import { describe, it, expect } from 'vitest';
import { findRatingAfterKey } from './find-rating-after-key.util';

describe('findRatingAfterKey', () => {
  it('F-05 AC-3: the arrows step by one and stop at the first and the last star', () => {
    expect(findRatingAfterKey('ArrowRight', 3, { min: 1, max: 5 })).toBe(4);
    expect(findRatingAfterKey('ArrowRight', 5, { min: 1, max: 5 })).toBe(5);
    expect(findRatingAfterKey('ArrowLeft', 3, { min: 1, max: 5 })).toBe(2);
    expect(findRatingAfterKey('ArrowLeft', 1, { min: 1, max: 5 })).toBe(1);
  });

  it('F-05 AC-3: the first arrow with nothing chosen reaches the first star', () => {
    expect(findRatingAfterKey('ArrowRight', 0, { min: 1, max: 5 })).toBe(1);
    expect(findRatingAfterKey('ArrowDown', 0, { min: 1, max: 5 })).toBe(1);
  });

  it('F-05 AC-3: ArrowDown raises the rating and ArrowUp lowers it, as a radio group announces', () => {
    expect(findRatingAfterKey('ArrowDown', 3, { min: 1, max: 5 })).toBe(4);
    expect(findRatingAfterKey('ArrowDown', 5, { min: 1, max: 5 })).toBe(5);
    expect(findRatingAfterKey('ArrowUp', 3, { min: 1, max: 5 })).toBe(2);
    expect(findRatingAfterKey('ArrowUp', 1, { min: 1, max: 5 })).toBe(1);
  });

  it('F-05 AC-3: Home and End jump to the ends, any other key moves nothing', () => {
    expect(findRatingAfterKey('Home', 3, { min: 1, max: 5 })).toBe(1);
    expect(findRatingAfterKey('End', 3, { min: 1, max: 5 })).toBe(5);
    expect(findRatingAfterKey('a', 3, { min: 1, max: 5 })).toBeNull();
  });
});
