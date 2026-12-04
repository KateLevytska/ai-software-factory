import type { Params } from '@angular/router';
import { HotelsQueryParam } from '../models/hotels-query-param.enum';
import type { HotelSearchCriteria } from '../models/hotels.model';
import { buildSearchQuery } from './build-search-query.util';

const STAY_PARAMS = [HotelsQueryParam.CheckIn, HotelsQueryParam.CheckOut, HotelsQueryParam.Guests];

/** What a hotel's page takes from the search (AC-3): the dates and the guests, so its rooms are searched at once. */
export function buildHotelLinkQuery(criteria: HotelSearchCriteria): Params {
  const query = buildSearchQuery(criteria);
  return Object.fromEntries(
    STAY_PARAMS.filter(param => param in query).map(param => [param, query[param]])
  );
}
