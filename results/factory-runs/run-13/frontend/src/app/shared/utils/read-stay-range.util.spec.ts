import { describe, it, expect } from 'vitest';
import { readStayRange } from './read-stay-range.util';

describe('readStayRange', () => {
  it('F-21 AC-3: reads two days written as the API takes them, and nothing else @BKG-INV-003', () => {
    expect(readStayRange('2026-12-10', '2026-12-13')).toEqual({
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
    });
    expect(readStayRange('2026-12-10', null)).toBeNull();
    expect(readStayRange('2026-12-10', 'tomorrow')).toBeNull();
  });
});
