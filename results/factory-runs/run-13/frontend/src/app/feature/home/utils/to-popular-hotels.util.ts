import { AppRoute } from '@core/routing/app-route.enum';
import type { PopularHotelList } from '@shared/api/generated/api-models';
import type { PopularHotelViewModel } from '../models/popular-hotels.model';
import { formatFreeRooms } from './format-free-rooms.util';

/** The API's popular hotels as the cards show them, in the API's order and at most `limit` (BKG-HOME-001, FE-DATA-03); the number of bookings is not in the answer. */
export function toPopularHotels(
  list: PopularHotelList,
  locale: string,
  limit: number
): PopularHotelViewModel[] {
  return list.items.slice(0, limit).map(hotel => ({
    id: hotel.id,
    name: hotel.name,
    city: hotel.city,
    stars: hotel.stars,
    photo: hotel.photo ?? null,
    roomsText: formatFreeRooms(hotel.freeRoomsTonight, locale),
    link: ['/', AppRoute.Hotels, hotel.id],
  }));
}
