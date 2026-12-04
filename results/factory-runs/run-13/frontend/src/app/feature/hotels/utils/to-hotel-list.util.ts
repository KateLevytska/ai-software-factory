import { AppRoute } from '@core/routing/app-route.enum';
import type { HotelCard, HotelCardPage } from '@shared/api/generated/api-models';
import { describeScore } from '@shared/utils/describe-score.util';
import { formatPrice } from '@shared/utils/format-price.util';
import type { HotelCardViewModel, HotelListViewModel } from '../models/hotels.model';

function toCard(card: HotelCard, locale: string): HotelCardViewModel {
  return {
    id: card.id,
    name: card.name,
    photo: card.photo ?? null,
    stars: card.stars,
    city: card.city,
    country: card.country,
    amenities: card.amenities,
    priceText: formatPrice(card.priceFrom.amount, card.priceFrom.currency, locale),
    score: describeScore(card.score, card.reviewCount, locale),
    link: ['/', AppRoute.Hotels, card.id],
  };
}

/** A page of the API's hotel cards as the list shows it (FE-DATA-03): prices and scores in words, the count of pages. */
export function toHotelList(page: HotelCardPage, locale: string): HotelListViewModel {
  return {
    items: page.items.map(card => toCard(card, locale)),
    total: page.total,
    pageCount: Math.ceil(page.total / Math.max(1, page.size)),
  };
}
