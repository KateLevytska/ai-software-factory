import { PRODUCT_CONFIG } from '@core/config/product.config';
import { HotelSort } from '@shared/api/generated/api-models';
import type { HotelSearchCriteria } from './hotels.model';

/** The search that asks nothing: every hotel, most popular first, the first page. */
export const EMPTY_SEARCH_CRITERIA: HotelSearchCriteria = {
  city: null,
  hotelId: null,
  stay: null,
  guests: PRODUCT_CONFIG.domain.stay.guestsMin,
  priceFrom: null,
  priceTo: null,
  amenities: [],
  sort: HotelSort.PopularityDesc,
  page: 1,
};
