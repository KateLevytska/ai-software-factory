import { describe, it, expect } from 'vitest';
import { buildHotelCard, buildHotelPage } from './build-hotel-card';

describe('buildHotelCard', () => {
  it('F-19 AC-3: gives a valid card whose values can be overridden, and a page of cards with a total', () => {
    expect(buildHotelCard({ name: 'City Garden' }).name).toBe('City Garden');
    expect(buildHotelCard().stars).toBe(4);
    const page = buildHotelPage([buildHotelCard()], 24);
    expect([page.items.length, page.total]).toEqual([1, 24]);
  });
});
