import { environment } from '@env/environment';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { buildPhoto } from '@shared/testing/build-room-offer';
import { Amenity, RoomCategory, type HotelDetails } from '@shared/api/generated/api-models';

/** The hotel's Google Maps link as the admin pasted it. */
export const MAP_LINK = `${environment.mapsUrl}/place/forest-lodge`;

/** A hotel as the API gives it, for the specs of the page; every value can be overridden. */
export function buildHotelDetails(overrides: Partial<HotelDetails> = {}): HotelDetails {
  return {
    id: 'h-1',
    name: 'Forest Lodge',
    city: 'Яремче',
    country: 'Україна',
    stars: 4,
    description: 'Дерев’яний готель серед смерекового лісу.',
    amenities: [Amenity.Wifi, Amenity.Parking],
    photos: [buildPhoto('p-1'), buildPhoto('p-2'), buildPhoto('p-3')],
    timeZone: 'Europe/Kyiv',
    checkInTime: PRODUCT_CONFIG.domain.stay.checkInTime,
    mapLink: MAP_LINK,
    location: { latitude: 48.45, longitude: 24.57 },
    score: 4.6,
    reviewCount: 128,
    categories: [RoomCategory.Double, RoomCategory.Suite],
    ...overrides,
  };
}
