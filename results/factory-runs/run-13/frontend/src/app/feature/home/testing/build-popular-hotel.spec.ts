import { describe, it, expect } from 'vitest';
import { buildPopularHotel, buildPopularHotelList } from './build-popular-hotel';

describe('buildPopularHotel', () => {
  it('F-20 AC-2: gives a valid hotel that an override changes and a list that holds the hotels', () => {
    const hotel = buildPopularHotel({ name: 'Other', freeRoomsTonight: 0 });
    expect(hotel).toMatchObject({ id: 'h-1', name: 'Other', stars: 4, freeRoomsTonight: 0 });
    expect(buildPopularHotelList([hotel]).items).toEqual([hotel]);
  });
});
