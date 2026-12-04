import { describe, it, expect } from 'vitest';
import { buildDeskBooking, buildDeskHotels, buildDeskPage } from './build-desk-booking';

describe('build-desk-booking', () => {
  it('builds a booking with overrides, a page with its total and as many hotels as asked', () => {
    expect(buildDeskBooking({ id: 'b-9' }).id).toBe('b-9');
    expect(buildDeskPage([buildDeskBooking()], 30).total).toBe(30);
    expect(buildDeskHotels(2).items.map(hotel => hotel.id)).toEqual(['h-1', 'h-2']);
  });
});
