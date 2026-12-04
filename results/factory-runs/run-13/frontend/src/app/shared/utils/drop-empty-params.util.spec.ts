import { describe, it, expect } from 'vitest';
import { dropEmptyParams } from './drop-empty-params.util';

describe('dropEmptyParams', () => {
  it('F-21 AC-3: keeps what was chosen, a zero included, and drops what was not', () => {
    expect(dropEmptyParams({ a: 'x', b: null, c: undefined, d: 0 })).toEqual({ a: 'x', d: 0 });
  });

  it('F-29 AC-2: keeps what has a value, zero and an empty list included, and leaves out null and undefined', () => {
    expect(dropEmptyParams({ a: 1, b: null, c: undefined, d: 0, e: [] })).toEqual({
      a: 1,
      d: 0,
      e: [],
    });
  });
});
