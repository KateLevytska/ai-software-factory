import { RoomOffer } from '@shared/api/generated/api-models';
import { ROOM_FEATURE_LOOK } from '@shared/models/hotel-facts.constants';
import { NIGHT_FORMS } from '@shared/models/stay-texts.constants';
import { choosePlural } from '@shared/utils/choose-plural.util';
import { formatPrice } from '@shared/utils/format-price.util';
import { HOTEL_DETAILS_TEXT } from '../models/hotel-details.constants';
import { OfferView } from '../models/offer-view.model';

/** An offer with its facts and prices in words; the prices are the API's, never recomputed (BKG-RES-001). */
export function toOfferView(offer: RoomOffer): OfferView {
  return {
    ...offer,
    facts: HOTEL_DETAILS_TEXT.facts(offer.rooms, offer.capacity, offer.areaM2),
    featureLooks: offer.features.map(feature => ROOM_FEATURE_LOOK[feature]),
    perNight: HOTEL_DETAILS_TEXT.perNight(formatPrice(offer.pricePerNight, offer.currency)),
    forStay: HOTEL_DETAILS_TEXT.forStay(
      formatPrice(offer.totalPrice, offer.currency),
      choosePlural(offer.nights, NIGHT_FORMS)
    ),
  };
}
