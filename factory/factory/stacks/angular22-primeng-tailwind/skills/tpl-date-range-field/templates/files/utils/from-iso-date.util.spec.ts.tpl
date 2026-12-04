import { describe, it, expect } from 'vitest';
import { fromIsoDate } from './from-iso-date.util';

describe('fromIsoDate', () => {
  it('reads a calendar day as its local midnight', () => {
    expect(fromIsoDate('2026-12-12')).toEqual(new Date(2026, 11, 12));
  });
});
