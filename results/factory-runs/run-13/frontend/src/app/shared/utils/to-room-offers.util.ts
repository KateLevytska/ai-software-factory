import type { RoomOfferPage } from '@shared/api/generated/api-models';
import { GUEST_WORDS } from '@shared/models/guest-words.constants';
import { CATEGORY_TEXT } from '@shared/models/room-category-text.constants';
import { MIDDLE_DOT } from '@shared/models/typography.constants';
import { formatCount } from '@shared/utils/format-count.util';
import { formatNights } from '@shared/utils/format-nights.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { AREA_UNIT, ROOM_COUNT_WORDS } from '@shared/models/room-words.constants';
import type { RoomListViewModel, RoomOfferViewModel } from '@shared/models/room-offers.model';

const FACTS_SEPARATOR = ` ${MIDDLE_DOT} `;

function toOffer(offer: RoomOfferPage['items'][number], locale: string): RoomOfferViewModel {
  return {
    id: offer.id,
    name: offer.name,
    categoryText: CATEGORY_TEXT[offer.category],
    factsText: [
      formatCount(offer.roomsCount, ROOM_COUNT_WORDS, locale),
      formatCount(offer.capacity, GUEST_WORDS, locale),
      formatCount(offer.area, AREA_UNIT, locale),
    ].join(FACTS_SEPARATOR),
    description: offer.description,
    features: offer.features,
    photos: offer.photos,
    photo: offer.photos[0] ?? null,
    nightText: formatPrice(offer.pricePerNight.amount, offer.pricePerNight.currency, locale),
    stayText: formatPrice(offer.total.amount, offer.total.currency, locale),
    nightsText: formatNights(offer.nights, locale),
  };
}

/** The API's offers as the cards show them (FE-DATA-03): facts, prices and nights in words, by the formatter of the product's currency, in the API's order. */
export function toRoomOffers(page: RoomOfferPage, locale: string): RoomListViewModel {
  return { items: page.items.map(offer => toOffer(offer, locale)), total: page.total };
}
