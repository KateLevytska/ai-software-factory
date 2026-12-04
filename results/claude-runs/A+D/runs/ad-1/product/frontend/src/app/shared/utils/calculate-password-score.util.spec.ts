import { describe, it, expect } from 'vitest';
import { calculatePasswordScore } from './calculate-password-score.util';

describe('calculatePasswordScore', () => {
  it('gives no point to an empty password', () => {
    expect(calculatePasswordScore('')).toBe(0);
  });

  it('takes the point of a common pattern away', () => {
    expect(calculatePasswordScore('Password#1')).toBe(5);
    expect(calculatePasswordScore('Hotel#2026')).toBe(6);
  });

  it('gives the full score to a long strong password', () => {
    expect(calculatePasswordScore('Hotel#2026Kyiv!!')).toBe(8);
  });
});
