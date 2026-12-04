import { describe, it, expect } from 'vitest';
import { readPageNumber } from './read-page-number.util';

describe('readPageNumber', () => {
  it('F-33 AC-1: reads a page from 1 and takes the first page for anything else', () => {
    expect(readPageNumber('3')).toBe(3);
    expect(readPageNumber(undefined)).toBe(1);
    expect(readPageNumber('0')).toBe(1);
    expect(readPageNumber('-2')).toBe(1);
    expect(readPageNumber('1.5')).toBe(1);
    expect(readPageNumber('abc')).toBe(1);
  });
});
