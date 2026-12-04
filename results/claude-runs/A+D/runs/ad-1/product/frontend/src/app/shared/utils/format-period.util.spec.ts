import { describe, it, expect } from 'vitest';
import { formatPeriod } from './format-period.util';

describe('formatPeriod', () => {
  it('writes a period of one month once', () => {
    expect(formatPeriod('2026-12-05', '2026-12-07')).toBe('5–7 груд.');
  });

  it('names both months, and the years only across a new year', () => {
    expect(formatPeriod('2026-11-30', '2026-12-02')).toBe('30 лист. – 2 груд.');
    expect(formatPeriod('2026-12-30', '2027-01-02')).toContain('2027');
  });
});
