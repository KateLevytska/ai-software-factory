import { describe, it, expect } from 'vitest';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AdminHotel, Amenity } from '@shared/api/generated/api-models';
import { buildHotelFormValue } from './build-hotel-form-value.util';

const HOTEL = {
  id: 'hotel-1',
  name: 'Опера',
  city: 'Львів',
  country: 'Україна',
  stars: 4,
  description: 'Біля театру',
  amenities: [Amenity.Wifi],
  timeZone: 'Europe/Kyiv',
  checkInTime: '15:00',
  mapLink: 'https://maps.google.com/?q=49.84,24.03',
  receptionistIds: ['staff-1'],
} as AdminHotel;

describe('buildHotelFormValue', () => {
  it('F-09 AC-1: opens a changed hotel with its values and a new one empty @BKG-RES-003', () => {
    expect(buildHotelFormValue(HOTEL, 'UTC')).toMatchObject({
      name: 'Опера',
      timeZone: 'Europe/Kyiv',
      stars: 4,
    });
    expect(buildHotelFormValue(null, 'Europe/Kyiv')).toMatchObject({
      name: '',
      timeZone: 'Europe/Kyiv',
      checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
      amenities: [],
    });
  });
});
