import { describe, it, expect } from 'vitest';
import { buildHotelDetails } from './build-hotel-details';

describe('hotel builders', () => {
  it('F-21 AC-1: build what the API answers, with every value overridable', () => {
    expect(buildHotelDetails({ name: 'Other' }).name).toBe('Other');
    expect(buildHotelDetails().photos).toHaveLength(3);
  });
});
