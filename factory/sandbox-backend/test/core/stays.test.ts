// The stay rule shared by search and booking (BKG-INV-003), tested without a database.
import { describe, expect, it } from 'vitest';
import { checkStay, countNightsBetween } from '../../src/core/stays.ts';

const limits = { today: '2026-11-18', maxAdvanceDays: 365, maxNights: 30 };

describe('stays @BKG-INV-003', () => {
  it('counts nights by dates, also across a DST change @BKG-INV-004', () => {
    expect(countNightsBetween('2027-03-27', '2027-03-29')).toBe(2);
    expect(countNightsBetween('2026-12-31', '2027-01-02')).toBe(2);
  });

  it('accepts today and the last day of the window', () => {
    expect(() => checkStay('2026-11-18', '2026-11-19', limits)).not.toThrow();
    expect(() => checkStay('2027-11-18', '2027-11-19', limits)).not.toThrow();
  });

  it.each([
    ['2026-11-17', '2026-11-19', 'Check-in cannot be in the past.'],
    ['2027-11-19', '2027-11-20', 'Bookings open up to 365 days ahead.'],
    ['2026-11-20', '2026-11-20', 'Choose at least one night.'],
    ['2026-12-01', '2027-01-01', 'A stay can last up to 30 nights.'],
    ['2026-02-30', '2026-03-02', '"2026-02-30" is not a calendar date.'],
  ])('rejects %s → %s', (checkIn, checkOut, message) => {
    expect(() => checkStay(checkIn, checkOut, limits)).toThrow(message);
  });
});
