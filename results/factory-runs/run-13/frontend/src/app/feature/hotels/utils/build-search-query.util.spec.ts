import { describe, it, expect } from 'vitest';
import { Amenity, HotelSort } from '@shared/api/generated/api-models';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { buildSearchQuery } from './build-search-query.util';
import { readSearchCriteria } from './read-search-criteria.util';

describe('buildSearchQuery', () => {
  it('F-19 AC-2: writes nothing for the search that asks nothing', () => {
    expect(buildSearchQuery(EMPTY_SEARCH_CRITERIA)).toEqual({});
  });

  it('F-19 AC-2: writes only what differs, and reading it again gives the same search @BKG-RES-002', () => {
    const criteria = {
      ...EMPTY_SEARCH_CRITERIA,
      hotelId: 'h-2',
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 4,
      priceTo: 900,
      amenities: [Amenity.Spa],
      sort: HotelSort.PriceDesc,
      page: 3,
    };
    const query = buildSearchQuery(criteria);
    expect(query).toEqual({
      hotelId: 'h-2',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      guests: 4,
      priceTo: 900,
      amenities: ['spa'],
      sort: 'price,desc',
      page: 3,
    });
    const raw = Object.fromEntries(
      Object.entries(query).map(([key, value]) => [
        key,
        Array.isArray(value) ? value : String(value),
      ])
    );
    expect(readSearchCriteria(raw)).toEqual(criteria);
  });
});
