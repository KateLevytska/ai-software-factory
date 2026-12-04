import { describe, it, expect } from 'vitest';
import { countNights } from './count-nights.util';

describe('countNights', () => {
  it('counts the nights of a half-open stay', () => {
    expect(countNights('2026-12-01', '2026-12-04')).toBe(3);
  });

  it('is zero for same-day, reversed or invalid input', () => {
    expect(countNights('2026-12-01', '2026-12-01')).toBe(0);
    expect(countNights('2026-12-04', '2026-12-01')).toBe(0);
    expect(countNights('', '2026-12-01')).toBe(0);
  });

  it('is not affected by a DST change inside the stay @BKG-INV-004', () => {
    expect(countNights('2027-03-27', '2027-03-29')).toBe(2);
    expect(countNights('2027-10-30', '2027-11-01')).toBe(2);
  });

  it('crosses month and year boundaries', () => {
    expect(countNights('2026-12-30', '2027-01-02')).toBe(3);
  });
});
