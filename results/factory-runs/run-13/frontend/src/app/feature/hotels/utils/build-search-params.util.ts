import { HOTELS_CONFIG } from '../hotels.config';
import type { HotelSearchCriteria } from '../models/hotels.model';
import { buildSearchQuery } from './build-search-query.util';

type ParamValue = string | number | readonly string[];

/**
 * The API's query for a search (BKG-RES-002): what the URL says, with the guests and the sort always
 * given, the page counted from 0 and `size` always.
 */
export function buildSearchParams(criteria: HotelSearchCriteria): Record<string, ParamValue> {
  const query: Record<string, ParamValue> = buildSearchQuery(criteria);
  return {
    ...query,
    guests: criteria.guests,
    sort: criteria.sort,
    page: criteria.page - 1,
    size: HOTELS_CONFIG.pageSize,
  };
}
