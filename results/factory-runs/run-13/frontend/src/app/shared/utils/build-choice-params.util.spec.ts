import { describe, it, expect } from 'vitest';
import { buildChoiceParams } from './build-choice-params.util';

describe('buildChoiceParams', () => {
  it('F-26 AC-2: asks for the stay and the guests, with the page size', () => {
    expect(
      buildChoiceParams({
        stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
        guests: 2,
      })
    ).toEqual({ checkIn: '2026-12-10', checkOut: '2026-12-13', guests: 2, size: 100 });
  });
});
