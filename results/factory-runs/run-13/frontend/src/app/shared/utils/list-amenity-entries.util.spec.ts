import { describe, it, expect } from 'vitest';
import { Amenity } from '@shared/api/generated/api-models';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { listAmenityEntries } from './list-amenity-entries.util';

const AMENITIES = [Amenity.Wifi, Amenity.Parking, Amenity.Pool];

describe('listAmenityEntries', () => {
  it('F-08 AC-1: lists only the first amenities in the default variant', () => {
    const entries = listAmenityEntries(
      AmenityListVariant.Default,
      { amenities: AMENITIES, features: [] },
      2
    );
    expect(entries.map(entry => entry.icon)).toEqual(['wifi', 'car']);
  });

  it('F-08 AC-1: lists every amenity as a tile, each with its own icon', () => {
    const entries = listAmenityEntries(
      AmenityListVariant.Tiles,
      { amenities: AMENITIES, features: [] },
      2
    );
    expect(entries.map(entry => entry.icon)).toEqual(['wifi', 'car', 'amenity-pool']);
    expect(new Set(entries.map(entry => entry.label)).size).toBe(3);
  });

  it('F-08 AC-1: lists the features of a room and leaves out one the product does not know', () => {
    const entries = listAmenityEntries(
      AmenityListVariant.Features,
      { amenities: AMENITIES, features: ['balcony', 'jacuzzi', 'safe'] },
      2
    );
    expect(entries.map(entry => entry.label)).toEqual(['Балкон', 'Сейф']);
  });
});
