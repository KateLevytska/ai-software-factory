import type { AdminHotel } from '@shared/api/generated/api-models';
import type { HotelFormModel } from '../models/hotel-form.model';

/** The values a hotel's form opens with, from the hotel the API gave (FE-DATA-03). */
export function toHotelFormModel(hotel: AdminHotel): HotelFormModel {
  return {
    name: hotel.name,
    city: hotel.city,
    country: hotel.country,
    stars: String(hotel.stars),
    description: hotel.description,
    timeZone: hotel.timeZone,
    checkInTime: hotel.checkInTime,
    mapLink: hotel.mapLink,
    amenities: [...hotel.amenities],
    receptionistIds: hotel.receptionists.map(receptionist => receptionist.id),
  };
}
