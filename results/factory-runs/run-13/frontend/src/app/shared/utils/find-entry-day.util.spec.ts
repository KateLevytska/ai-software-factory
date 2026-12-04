import { describe, it, expect } from 'vitest';
import { findEntryDay } from './find-entry-day.util';

const DECEMBER = { month: 11, year: 2026 };
const NO_LIMITS = { minDate: null, maxDate: null };

describe('findEntryDay', () => {
  it('F-04 AC-2: enters the month at the chosen check-in when it lies in it', () => {
    expect(findEntryDay(new Date(2026, 11, 12), DECEMBER, NO_LIMITS)).toBe(12);
  });

  it('F-04 AC-2: enters at the first day when nothing is chosen, or the check-in lies in another month', () => {
    expect(findEntryDay(null, DECEMBER, NO_LIMITS)).toBe(1);
    expect(findEntryDay(new Date(2026, 10, 30), DECEMBER, NO_LIMITS)).toBe(1);
  });

  it('F-04 AC-2: enters at the first day that can be chosen, never at a struck-through one', () => {
    const limits = { minDate: new Date(2026, 11, 5), maxDate: new Date(2026, 11, 28) };
    expect(findEntryDay(null, DECEMBER, limits)).toBe(5);
    expect(findEntryDay(new Date(2026, 11, 2), DECEMBER, limits)).toBe(5);
    expect(findEntryDay(new Date(2026, 11, 30), DECEMBER, limits)).toBe(5);
  });

  it('F-04 AC-2: a month with no day that can be chosen has no entry', () => {
    expect(findEntryDay(null, DECEMBER, { minDate: new Date(2027, 0, 3), maxDate: null })).toBe(0);
    expect(findEntryDay(null, DECEMBER, { minDate: null, maxDate: new Date(2026, 10, 20) })).toBe(
      0
    );
  });
});
