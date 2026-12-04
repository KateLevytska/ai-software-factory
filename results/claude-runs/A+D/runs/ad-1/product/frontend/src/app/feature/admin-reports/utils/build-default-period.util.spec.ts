import { describe, it, expect } from 'vitest';
import { buildDefaultPeriod } from './build-default-period.util';

describe('buildDefaultPeriod', () => {
  it('F-11 AC-1: opens on the four weeks ending today @BKG-RPT-001', () => {
    expect(buildDefaultPeriod(new Date(2026, 11, 2))).toEqual({
      checkIn: '2026-11-05',
      checkOut: '2026-12-02',
    });
  });
});
