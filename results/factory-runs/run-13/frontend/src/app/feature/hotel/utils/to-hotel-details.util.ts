import type { HotelDetails } from '@shared/api/generated/api-models';
import { describeScore } from '@shared/utils/describe-score.util';
import type { HotelDetailsViewModel } from '../models/hotel-details.model';

/** The API's hotel as its page shows it (FE-DATA-03): the score in words, none while there is no review. */
export function toHotelDetails(hotel: HotelDetails, locale: string): HotelDetailsViewModel {
  return {
    id: hotel.id,
    name: hotel.name,
    stars: hotel.stars,
    timeZone: hotel.timeZone,
    checkInTime: hotel.checkInTime,
    city: hotel.city,
    country: hotel.country,
    description: hotel.description,
    amenities: hotel.amenities,
    photos: hotel.photos,
    mapLink: hotel.mapLink,
    location: hotel.location,
    score: describeScore(hotel.score, hotel.reviewCount, locale),
    categories: hotel.categories,
  };
}
