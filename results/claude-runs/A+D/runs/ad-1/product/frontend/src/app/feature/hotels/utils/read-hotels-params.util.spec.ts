import { describe, it, expect } from 'vitest';
import { HotelSort } from '@shared/api/generated/api-models';
import { readHotelsParams } from './read-hotels-params.util';

describe('readHotelsParams', () => {
  it('F-05 AC-6: reads the search, filters, sort and page from the URL @BKG-RES-002', () => {
    expect(
      readHotelsParams({
        city: 'Київ',
        checkIn: '2027-03-02',
        checkOut: '2027-03-04',
        guests: '2',
        amenities: ['wifi', 'pool'],
        sort: 'price,asc',
        page: '2',
        priceMin: '500',
      })
    ).toEqual({
      city: 'Київ',
      hotelId: undefined,
      checkIn: '2027-03-02',
      checkOut: '2027-03-04',
      guests: 2,
      priceMin: '500',
      priceMax: undefined,
      amenities: ['wifi', 'pool'],
      sort: HotelSort.PriceAsc,
      page: 2,
    });
  });

  it('falls back to the defaults for what is missing or wrong', () => {
    const params = readHotelsParams({
      sort: 'rating,asc',
      guests: 'x',
      page: '-1',
      amenities: 'wifi',
    });
    expect(params).toMatchObject({
      sort: HotelSort.PopularityDesc,
      guests: undefined,
      page: 0,
      amenities: ['wifi'],
    });
  });
});
