import { describe, it, expect } from 'vitest';
import { listPagerPages } from './list-pager-pages.util';

describe('listPagerPages', () => {
  it('F-09 AC-1: lists every page when they fit', () => {
    expect(listPagerPages(2, 3, 5)).toEqual([1, 2, 3]);
  });

  it('F-09 AC-1: puts the current page in the middle of the window', () => {
    expect(listPagerPages(10, 20, 5)).toEqual([8, 9, 10, 11, 12]);
  });

  it('F-09 AC-1: keeps the window inside the first and the last page', () => {
    expect(listPagerPages(1, 20, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(listPagerPages(20, 20, 5)).toEqual([16, 17, 18, 19, 20]);
  });

  it('F-09 AC-1: lists nothing when there are no pages', () => {
    expect(listPagerPages(1, 0, 5)).toEqual([]);
  });
});
