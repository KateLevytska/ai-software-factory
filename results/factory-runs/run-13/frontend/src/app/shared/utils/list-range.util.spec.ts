import { describe, it, expect } from 'vitest';
import { listRange } from './list-range.util';

describe('listRange', () => {
  it('F-05 AC-3: lists the numbers from the first to the last, both included', () => {
    expect(listRange(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(listRange(3, 3)).toEqual([3]);
  });

  it('F-05 AC-3: an end before the start is an empty list', () => {
    expect(listRange(5, 1)).toEqual([]);
  });
});
