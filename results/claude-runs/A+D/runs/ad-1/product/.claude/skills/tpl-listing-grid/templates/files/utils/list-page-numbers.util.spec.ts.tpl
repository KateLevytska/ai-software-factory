import { describe, it, expect } from 'vitest';
import { listPageNumbers } from './list-page-numbers.util';

describe('listPageNumbers', () => {
  it('shows every page when there are few', () => {
    expect(listPageNumbers(0, 3, 5)).toEqual([0, 1, 2]);
  });

  it('keeps the current page in the middle', () => {
    expect(listPageNumbers(5, 10, 5)).toEqual([3, 4, 5, 6, 7]);
  });

  it('slides to the first and the last pages', () => {
    expect(listPageNumbers(0, 10, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(listPageNumbers(9, 10, 5)).toEqual([5, 6, 7, 8, 9]);
  });

  it('shows nothing without pages', () => {
    expect(listPageNumbers(0, 0, 5)).toEqual([]);
  });
});
