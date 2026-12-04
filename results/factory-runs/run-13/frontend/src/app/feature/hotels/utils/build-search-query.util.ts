import type { Params } from '@angular/router';
import { dropEmptyParams } from '@shared/utils/drop-empty-params.util';
import { EMPTY_SEARCH_CRITERIA } from '../models/hotels-defaults.constants';
import { HotelsQueryParam } from '../models/hotels-query-param.enum';
import type { HotelSearchCriteria } from '../models/hotels.model';

/**
 * The page's URL for a search (AC-2): only what differs from the search that asks nothing, so the
 * address stays short and the same search is always the same address. The page is counted from 1.
 */
export function buildSearchQuery(criteria: HotelSearchCriteria): Params {
  const empty = EMPTY_SEARCH_CRITERIA;
  const query: Params = {
    [HotelsQueryParam.City]: criteria.city,
    [HotelsQueryParam.HotelId]: criteria.hotelId,
    [HotelsQueryParam.CheckIn]: criteria.stay?.checkIn,
    [HotelsQueryParam.CheckOut]: criteria.stay?.checkOut,
    [HotelsQueryParam.Guests]: criteria.guests === empty.guests ? null : criteria.guests,
    [HotelsQueryParam.PriceFrom]: criteria.priceFrom,
    [HotelsQueryParam.PriceTo]: criteria.priceTo,
    [HotelsQueryParam.Amenities]: criteria.amenities.length > 0 ? [...criteria.amenities] : null,
    [HotelsQueryParam.Sort]: criteria.sort === empty.sort ? null : criteria.sort,
    [HotelsQueryParam.Page]: criteria.page === empty.page ? null : criteria.page,
  };
  return dropEmptyParams(query);
}
