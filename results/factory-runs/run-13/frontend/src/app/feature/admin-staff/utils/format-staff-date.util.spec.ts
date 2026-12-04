import { describe, it, expect } from 'vitest';
import { formatStaffDate } from './format-staff-date.util';

describe('formatStaffDate', () => {
  it('F-36 AC-1: shows the day the moment falls on as day, month and year in the locale', () => {
    expect(formatStaffDate('2026-12-02T12:00:00Z', 'uk-UA')).toBe('02.12.2026');
  });
});
