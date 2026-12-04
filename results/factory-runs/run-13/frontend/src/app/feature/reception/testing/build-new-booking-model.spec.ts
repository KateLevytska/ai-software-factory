import { describe, it, expect } from 'vitest';
import { buildNewBookingModel } from './build-new-booking-model';

describe('build-new-booking-model', () => {
  it('builds a visitor with a stay and a room, and takes overrides', () => {
    expect(buildNewBookingModel().roomId).toBe('r-1');
    expect(buildNewBookingModel({ guests: 3 }).guests).toBe(3);
  });
});
