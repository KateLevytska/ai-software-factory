import { describe, it, expect } from 'vitest';
import { getTodayIn } from './get-today-in.util';

describe('getTodayIn', () => {
  const lateEveningUtc = new Date('2026-11-18T22:30:00Z');

  it('uses the location zone, so late UTC evening is already tomorrow in Kyiv @BKG-INV-004', () => {
    expect(getTodayIn('Europe/Kyiv', lateEveningUtc)).toBe('2026-11-19');
    expect(getTodayIn('UTC', lateEveningUtc)).toBe('2026-11-18');
    expect(getTodayIn('America/New_York', lateEveningUtc)).toBe('2026-11-18');
  });
});
