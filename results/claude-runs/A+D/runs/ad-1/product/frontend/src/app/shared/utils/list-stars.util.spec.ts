import { describe, it, expect } from 'vitest';
import { listStars } from './list-stars.util';

describe('listStars', () => {
  it('gives one item per star and none for no stars', () => {
    expect(listStars(3)).toEqual([0, 1, 2]);
    expect(listStars(0)).toEqual([]);
  });
});
