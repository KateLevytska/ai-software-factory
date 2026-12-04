import { PRODUCT_CONFIG } from '@core/config/product.config';
import {
  RoomCategory,
  type Photo,
  type RoomOffer,
  type RoomOfferPage,
} from '@shared/api/generated/api-models';

/** A photo as the API gives it, for the specs of the pages. */
export function buildPhoto(id = 'p-1'): Photo {
  return {
    id,
    small: `/photos/${id}-s.webp`,
    medium: `/photos/${id}-m.webp`,
    large: `/photos/${id}-l.webp`,
  };
}

/** A room's offer as the API gives it; every value can be overridden. */
export function buildRoomOffer(overrides: Partial<RoomOffer> = {}): RoomOffer {
  const currency = PRODUCT_CONFIG.identity.currency;
  return {
    id: 'r-1',
    name: 'Номер із видом на ліс',
    category: RoomCategory.Double,
    description: '',
    roomsCount: 1,
    capacity: 2,
    area: 22,
    features: ['wifi', 'balcony'],
    photos: [buildPhoto('r-1')],
    pricePerNight: { amount: 3200, currency },
    nights: 3,
    total: { amount: 9600, currency },
    ...overrides,
  };
}

/** A page of the API's offers. */
export function buildRoomPage(items: RoomOffer[]): RoomOfferPage {
  return { items, total: items.length, page: 0, size: 100 };
}
