import { describe, it, expect } from 'vitest';
import { Amenity } from '@shared/api/generated/api-models';
import { toHotelInput } from './to-hotel-input.util';

const VALUE = {
  name: ' Опера ',
  city: 'Львів ',
  country: 'Україна',
  stars: 4,
  description: ' Біля театру ',
  amenities: [Amenity.Wifi],
  timeZone: 'Europe/Kyiv',
  checkInTime: '15:00',
  mapLink: ' ',
  receptionistIds: ['staff-1'],
};

describe('toHotelInput', () => {
  it('F-09 AC-1: sends the fields trimmed, no link as null and the photos in order @BKG-RES-003', () => {
    expect(toHotelInput(VALUE, ['a.webp', 'b.webp'])).toMatchObject({
      name: 'Опера',
      city: 'Львів',
      description: 'Біля театру',
      mapLink: null,
      photos: ['a.webp', 'b.webp'],
    });
  });
});
