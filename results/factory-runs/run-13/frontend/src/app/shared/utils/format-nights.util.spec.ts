import { describe, it, expect } from 'vitest';
import { formatNights } from './format-nights.util';

describe('formatNights', () => {
  it('F-04 AC-3: puts the night in the right form of the number', () => {
    expect(formatNights(1, 'uk')).toBe('1 ніч');
    expect(formatNights(3, 'uk')).toBe('3 ночі');
    expect(formatNights(5, 'uk')).toBe('5 ночей');
    expect(formatNights(21, 'uk')).toBe('21 ніч');
  });
});
