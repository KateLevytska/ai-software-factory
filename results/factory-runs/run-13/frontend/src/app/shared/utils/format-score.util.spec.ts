import { describe, it, expect } from 'vitest';
import { formatScore } from './format-score.util';

describe('formatScore', () => {
  it('F-19 AC-3: writes a score with one decimal as the locale does', () => {
    expect(formatScore(4.6, 'uk')).toBe('4,6');
    expect(formatScore(4, 'uk')).toBe('4,0');
  });
});
