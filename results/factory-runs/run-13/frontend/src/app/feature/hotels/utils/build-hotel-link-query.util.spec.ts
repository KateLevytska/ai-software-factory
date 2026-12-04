import { describe, it, expect } from 'vitest';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { buildHotelLinkQuery } from './build-hotel-link-query.util';

describe('buildHotelLinkQuery', () => {
  it("F-19 AC-3: hands the dates and the guests to a hotel's page, and nothing else", () => {
    const query = buildHotelLinkQuery({
      ...EMPTY_SEARCH_CRITERIA,
      city: 'Львів',
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 2,
      priceFrom: 100,
      page: 2,
    });
    expect(query).toEqual({ checkIn: '2026-12-10', checkOut: '2026-12-13', guests: 2 });
  });

  it('F-19 AC-3: has no query for a search without dates', () => {
    expect(buildHotelLinkQuery(EMPTY_SEARCH_CRITERIA)).toEqual({});
  });
});
