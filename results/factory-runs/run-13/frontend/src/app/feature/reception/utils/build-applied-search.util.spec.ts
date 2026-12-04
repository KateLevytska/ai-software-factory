import { describe, it, expect } from 'vitest';
import { buildAppliedSearch } from './build-applied-search.util';

describe('buildAppliedSearch', () => {
  it('F-32 AC-2: is the stay and the guests of the request that was sent', () => {
    expect(
      buildAppliedSearch({
        roomId: 'r-1',
        checkIn: '2026-12-20',
        checkOut: '2026-12-22',
        guests: 3,
      })
    ).toEqual({ stay: { checkIn: '2026-12-20', checkOut: '2026-12-22' }, guests: 3 });
  });

  it('F-32 AC-2: is nothing before any request was sent', () => {
    expect(buildAppliedSearch(null)).toEqual({ stay: null, guests: 0 });
  });
});
