import { describe, it, expect } from 'vitest';
import { findZoneToday } from './find-zone-today.util';

const toParts = (day: Date): number[] => [day.getFullYear(), day.getMonth() + 1, day.getDate()];

describe('findZoneToday', () => {
  it('F-21 AC-5: just before midnight in one zone it is already the next day in a zone ahead @BKG-INV-004', () => {
    const instant = new Date('2026-12-02T23:30:00Z');
    expect(toParts(findZoneToday(instant, 'UTC'))).toEqual([2026, 12, 2]);
    expect(toParts(findZoneToday(instant, 'Europe/Kyiv'))).toEqual([2026, 12, 3]);
    expect(toParts(findZoneToday(instant, 'America/Los_Angeles'))).toEqual([2026, 12, 2]);
  });

  it('F-21 AC-5: counts the hotel’s day, not the browser’s, at the turn of the year @BKG-INV-004', () => {
    const instant = new Date('2026-12-31T22:30:00Z');
    expect(toParts(findZoneToday(instant, 'Pacific/Kiritimati'))).toEqual([2027, 1, 1]);
  });

  it('F-21 AC-5: without a zone it is the browser’s day, at midnight', () => {
    const day = findZoneToday(new Date(2026, 11, 2, 18, 45), undefined);
    expect([toParts(day), day.getHours()]).toEqual([[2026, 12, 2], 0]);
  });
});
