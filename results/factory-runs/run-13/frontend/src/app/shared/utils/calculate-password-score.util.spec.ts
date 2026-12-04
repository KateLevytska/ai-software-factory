import { describe, it, expect } from 'vitest';
import { calculatePasswordScore } from './calculate-password-score.util';

describe('calculatePasswordScore', () => {
  it('F-05 AC-3: an empty password has no points', () => {
    expect(calculatePasswordScore('')).toBe(0);
  });

  it('F-05 AC-3: counts one point for each of the eight things DEF-FLD-05 names', () => {
    // lowercase only, no weak pattern
    expect(calculatePasswordScore('xkcd')).toBe(2);
    // + uppercase, digit, special, 8 characters, no weak pattern
    expect(calculatePasswordScore('Xk7#mnbv')).toBe(6);
    // + 12 or more characters
    expect(calculatePasswordScore('Xk7#mnbvQw9!')).toBe(7);
    // + the longest length
    expect(calculatePasswordScore('Xk7#mnbvQw9!zT2$')).toBe(8);
  });

  it('F-05 AC-3: loses the last point to a common word or three equal characters in a row', () => {
    expect(calculatePasswordScore('Xk7#Password')).toBe(6);
    expect(calculatePasswordScore('Xk7#mnbvQw9!zzz')).toBe(6);
  });
});
