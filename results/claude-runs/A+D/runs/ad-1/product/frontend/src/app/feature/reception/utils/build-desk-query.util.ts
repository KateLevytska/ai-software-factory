import { PRODUCT_CONFIG } from '@core/config/product.config';
import { DeskFilterValue } from '../models/desk-filter.model';
import { DeskListQuery } from '../models/desk-query.model';

/** The list's question for the API: a page of the desk's size and only the filters that are set. */
export function buildDeskQuery(filter: DeskFilterValue, page: number): DeskListQuery {
  const { period, hotelId, roomId, statuses, query } = filter;
  return {
    page,
    size: PRODUCT_CONFIG.domain.pages.desk,
    ...(period ? { checkIn: period.checkIn, checkOut: period.checkOut } : {}),
    ...(hotelId ? { hotelId } : {}),
    ...(roomId ? { roomId } : {}),
    ...(statuses.length ? { status: statuses } : {}),
    ...(query ? { query } : {}),
  };
}
