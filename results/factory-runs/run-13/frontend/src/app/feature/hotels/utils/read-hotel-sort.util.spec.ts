import { describe, it, expect } from 'vitest';
import { HotelSort } from '@shared/api/generated/api-models';
import { readHotelSort } from './read-hotel-sort.util';

describe('readHotelSort', () => {
  it('F-19 AC-2: reads a sort of the closed list and falls back to popularity', () => {
    expect(readHotelSort('price,desc')).toBe(HotelSort.PriceDesc);
    expect(readHotelSort('stars,desc')).toBe(HotelSort.PopularityDesc);
    expect(readHotelSort(null)).toBe(HotelSort.PopularityDesc);
  });
});
