import { describe, it, expect } from 'vitest';
import { Amenity } from '@shared/api/generated/api-models';
import { listAmenities } from './list-amenities.util';

describe('listAmenities', () => {
  it('F-19 AC-2: keeps the amenities of the closed list once each, from a text or several', () => {
    expect(listAmenities('wifi')).toEqual([Amenity.Wifi]);
    expect(listAmenities(['pool', 'sauna', 'wifi', 'pool'])).toEqual([Amenity.Wifi, Amenity.Pool]);
    expect(listAmenities(undefined)).toEqual([]);
  });
});
