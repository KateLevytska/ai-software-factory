import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { HotelSort } from '@shared/api/generated/api-models';
import { buildHotelsQuery } from './build-hotels-query.util';

describe('buildHotelsQuery', () => {
  it('sends a stay only with both of its dates and a page of the product size @BKG-RES-002', () => {
    const query = buildHotelsQuery({
      checkIn: '2027-03-02',
      amenities: [],
      sort: HotelSort.PriceAsc,
      page: 1,
    });
    expect(query).toMatchObject({
      checkIn: undefined,
      checkOut: undefined,
      sort: HotelSort.PriceAsc,
      page: 1,
    });
    expect(query['size']).toBe(PRODUCT_CONFIG.domain.pages.hotels);
  });
});
