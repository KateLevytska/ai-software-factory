import { describe, it, expect } from 'vitest';
import { formatShownDate } from './format-shown-date.util';

describe('formatShownDate', () => {
  it('F-04 AC-1: shows the day and the short month of the locale', () => {
    expect(formatShownDate('2026-12-12', 'uk')).toBe('12 груд.');
  });
});
