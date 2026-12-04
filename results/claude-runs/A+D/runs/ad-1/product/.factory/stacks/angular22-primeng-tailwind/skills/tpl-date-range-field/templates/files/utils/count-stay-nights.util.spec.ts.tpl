import { describe, it, expect } from 'vitest';
import { countStayNights } from './count-stay-nights.util';

describe('countStayNights', () => {
  it('counts the nights between check-in and check-out', () => {
    expect(countStayNights({ checkIn: '2026-12-12', checkOut: '2026-12-15' })).toBe(3);
  });

  it('is not shifted by a change of clocks', () => {
    expect(countStayNights({ checkIn: '2026-10-24', checkOut: '2026-10-26' })).toBe(2);
  });
});
