import { describe, it, expect } from 'vitest';
import { Amenity, type AdminHotel } from '@shared/api/generated/api-models';
import { toHotelFormModel } from './to-hotel-form-model.util';

const HOTEL: AdminHotel = {
  id: 'h-1',
  name: 'Forest Lodge',
  city: 'Яремче',
  country: 'Україна',
  stars: 4,
  description: 'Затишний готель',
  amenities: [Amenity.Wifi, Amenity.Pool],
  timeZone: 'Europe/Kyiv',
  checkInTime: '15:00',
  mapLink: 'https://maps.app.goo.gl/x',
  location: { latitude: 48.4, longitude: 24.5 },
  receptionists: [
    { id: 'r-1', firstName: 'Олена', lastName: 'Іваненко', email: 'o@h.ua', hotelIds: ['h-1'] },
  ],
  photos: [],
};

describe('toHotelFormModel', () => {
  it('F-34 AC-1: opens the form with the hotel’s own values, its receptionists as ids and its stars as the choice holds them', () => {
    expect(toHotelFormModel(HOTEL)).toEqual({
      name: 'Forest Lodge',
      city: 'Яремче',
      country: 'Україна',
      stars: '4',
      description: 'Затишний готель',
      timeZone: 'Europe/Kyiv',
      checkInTime: '15:00',
      mapLink: 'https://maps.app.goo.gl/x',
      amenities: ['wifi', 'pool'],
      receptionistIds: ['r-1'],
    });
  });
});
