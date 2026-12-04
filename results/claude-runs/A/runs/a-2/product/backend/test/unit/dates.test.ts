import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isIsoDate, nightsWithin, todayIn, zonedInstant } from '../../src/core/dates.ts';

describe('calendar dates', () => {
  it('validates ISO dates, including impossible days', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('28.02.2026')).toBe(false);
  });

  it('adds days and counts nights across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });

  it("knows the hotel's today in its own time zone", () => {
    const instant = new Date('2026-12-01T22:30:00Z');
    expect(todayIn('Europe/Kyiv', instant)).toBe('2026-12-02');
    expect(todayIn('America/New_York', instant)).toBe('2026-12-01');
  });

  it('turns a wall-clock time of a hotel into an instant, also across daylight saving', () => {
    expect(zonedInstant('2026-12-10', '14:00', 'Europe/Kyiv').toISOString()).toBe('2026-12-10T12:00:00.000Z');
    expect(zonedInstant('2026-07-10', '14:00', 'Europe/Kyiv').toISOString()).toBe('2026-07-10T11:00:00.000Z');
    expect(zonedInstant('2026-03-29', '14:00', 'Europe/Kyiv').toISOString()).toBe('2026-03-29T11:00:00.000Z');
  });

  it('counts the nights of a stay that fall inside a period', () => {
    // A stay of 28.11–03.12 has 3 nights in November and 2 in December.
    expect(nightsWithin('2026-11-28', '2026-12-03', '2026-11-01', '2026-11-30')).toBe(3);
    expect(nightsWithin('2026-11-28', '2026-12-03', '2026-12-01', '2026-12-31')).toBe(2);
    expect(nightsWithin('2026-11-28', '2026-12-03', '2027-01-01', '2027-01-31')).toBe(0);
  });
});
