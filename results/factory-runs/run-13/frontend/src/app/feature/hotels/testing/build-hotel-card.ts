import { PRODUCT_CONFIG } from '@core/config/product.config';
import { Amenity, type HotelCard, type HotelCardPage } from '@shared/api/generated/api-models';

/** A hotel's card as the API gives it, for the specs of the list; every value can be overridden. */
export function buildHotelCard(overrides: Partial<HotelCard> = {}): HotelCard {
  return {
    id: 'h-1',
    name: 'Forest Lodge',
    city: 'Яремче',
    country: 'Україна',
    stars: 4,
    amenities: [Amenity.Wifi, Amenity.Parking],
    priceFrom: { amount: 3200, currency: PRODUCT_CONFIG.identity.currency },
    score: 4.6,
    reviewCount: 128,
    ...overrides,
  };
}

/** A page of the API's answer with `total` hotels in all. */
export function buildHotelPage(items: HotelCard[], total = items.length): HotelCardPage {
  return { items, total, page: 0, size: PRODUCT_CONFIG.domain.pages.hotels };
}
