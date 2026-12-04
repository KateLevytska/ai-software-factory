import { describe, it, expect } from 'vitest';
import type { PopularHotelList } from '@shared/api/generated/api-models';
import { HotelsMocks } from './hotels.mocks';

describe('HotelsMocks', () => {
  it('F-20 AC-2: answers the popular hotels with the contract’s fields and no number of bookings', () => {
    const { status, body } = HotelsMocks['GET /hotels/popular']!({ body: null });
    const list = body as PopularHotelList;
    expect(status).toBe(200);
    expect(list.items).toHaveLength(4);
    for (const hotel of list.items) {
      expect(Object.keys(hotel)).not.toContain('bookings');
      expect(hotel.freeRoomsTonight).toBeGreaterThanOrEqual(0);
    }
  });
});
