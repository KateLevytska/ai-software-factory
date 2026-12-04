import { describe, it, expect } from 'vitest';
import { BOOKING } from './booking-fixture';

describe('BOOKING fixture', () => {
  it('is a changeable booking awaiting the hotel', () => {
    expect(BOOKING.canChange).toBe(true);
    expect(BOOKING.nights).toBe(2);
  });
});
