import { PRODUCT_CONFIG } from '@core/config/product.config';
import { AdminHotel } from '@shared/api/generated/api-models';
import { HotelFormValue } from '../models/hotel-form-value.model';

/** A new hotel's stars start in the middle of the scale. */
const NEW_HOTEL_STARS = 3;

/** A changed hotel's form opens with its values; a new one's is empty, in the admin's own zone. */
export function buildHotelFormValue(hotel: AdminHotel | null, ownZone: string): HotelFormValue {
  if (!hotel)
    return {
      name: '',
      city: '',
      country: '',
      stars: NEW_HOTEL_STARS,
      description: '',
      amenities: [],
      timeZone: ownZone,
      checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
      mapLink: '',
      receptionistIds: [],
    };
  const { name, city, country, stars, description, timeZone, checkInTime } = hotel;
  return {
    name,
    city,
    country,
    stars,
    description,
    amenities: [...hotel.amenities],
    timeZone,
    checkInTime,
    mapLink: hotel.mapLink ?? '',
    receptionistIds: [...hotel.receptionistIds],
  };
}
