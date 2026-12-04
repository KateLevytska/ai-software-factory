import { describe, it, expect } from 'vitest';
import { buildBookingCard } from './build-booking-card.util';
import { BOOKING } from '../../../testing/booking-fixture';

describe('buildBookingCard', () => {
  it('words the stay, the party and the price of a booking', () => {
    const card = buildBookingCard(BOOKING);
    expect(card.place).toBe('Forest Lodge · Яремче');
    expect(card.dates).toContain('2 ночі');
    expect(card.party).toBe('101 · 2 гості');
    expect(card.price).toContain('2');
  });
});
