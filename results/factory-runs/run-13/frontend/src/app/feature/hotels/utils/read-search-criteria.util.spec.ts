import { describe, it, expect } from 'vitest';
import { Amenity, HotelSort } from '@shared/api/generated/api-models';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { readSearchCriteria } from './read-search-criteria.util';

describe('readSearchCriteria', () => {
  it('F-19 AC-2: reads nothing as the search that asks nothing', () => {
    expect(readSearchCriteria({})).toEqual(EMPTY_SEARCH_CRITERIA);
  });

  it('F-19 AC-2: reads every part of an address @BKG-RES-002', () => {
    const criteria = readSearchCriteria({
      city: 'Львів',
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      guests: '3',
      priceFrom: '500',
      priceTo: '2000',
      amenities: ['pool', 'wifi'],
      sort: 'price,asc',
      page: '2',
    });
    expect(criteria).toEqual({
      city: 'Львів',
      hotelId: null,
      stay: { checkIn: '2026-12-10', checkOut: '2026-12-13' },
      guests: 3,
      priceFrom: 500,
      priceTo: 2000,
      amenities: [Amenity.Wifi, Amenity.Pool],
      sort: HotelSort.PriceAsc,
      page: 2,
    });
  });

  it("F-19 AC-2: leaves out what means nothing — one date alone, a stranger's amenity, a wrong sort, a page below 1", () => {
    const criteria = readSearchCriteria({
      checkIn: '2026-12-10',
      amenities: 'sauna',
      sort: 'rating,asc',
      page: '0',
      priceFrom: '-5',
    });
    expect(criteria).toEqual(EMPTY_SEARCH_CRITERIA);
  });

  it('F-19 AC-4: keeps a number out of its range, for the API to refuse at its field', () => {
    expect(readSearchCriteria({ guests: '99' }).guests).toBe(99);
  });

  it('F-19 AC-2: a hotel wins over a city', () => {
    const criteria = readSearchCriteria({ city: 'Львів', hotelId: 'h-2' });
    expect([criteria.city, criteria.hotelId]).toEqual([null, 'h-2']);
  });
});
