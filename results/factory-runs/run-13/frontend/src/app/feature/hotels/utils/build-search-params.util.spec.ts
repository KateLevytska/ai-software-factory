import { describe, it, expect } from 'vitest';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { buildSearchParams } from './build-search-params.util';

describe('buildSearchParams', () => {
  it("F-19 AC-1: asks for the first page of the product's size with the default sort and guests @BKG-RES-002", () => {
    expect(buildSearchParams(EMPTY_SEARCH_CRITERIA)).toEqual({
      guests: 1,
      sort: 'popularity,desc',
      page: 0,
      size: 10,
    });
  });

  it('F-19 AC-2: counts the page from 0 for the API', () => {
    expect(buildSearchParams({ ...EMPTY_SEARCH_CRITERIA, page: 4 })['page']).toBe(3);
  });
});
