import { describe, it, expect } from 'vitest';
import { fromIsoDate } from './from-iso-date.util';
import { toIsoDate } from './to-iso-date.util';

describe('toIsoDate', () => {
  it('writes the local calendar day', () => {
    expect(toIsoDate(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
  });

  it('reads it back as the same local day', () => {
    expect(toIsoDate(fromIsoDate('2026-12-12'))).toBe('2026-12-12');
  });
});
