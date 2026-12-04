import type { Params } from '@angular/router';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { dropEmptyParams } from '@shared/utils/drop-empty-params.util';
import { HOTEL_CONFIG } from '../hotel.config';
import { HotelQueryParam } from '../models/hotel-query-param.enum';
import type { RoomSearchCriteria } from '../models/rooms.model';
import { formatRoomsBucket } from './format-rooms-bucket.util';

/** The page's URL for a search (AC-3): only what differs from the search that asks nothing, so the same search is always the same address. */
export function buildRoomQuery(criteria: RoomSearchCriteria): Params {
  const query: Params = {
    [HotelQueryParam.CheckIn]: criteria.stay?.checkIn,
    [HotelQueryParam.CheckOut]: criteria.stay?.checkOut,
    [HotelQueryParam.Guests]:
      criteria.guests === PRODUCT_CONFIG.domain.stay.guestsMin ? null : criteria.guests,
    [HotelQueryParam.Rooms]:
      criteria.rooms === null
        ? null
        : formatRoomsBucket(criteria.rooms, HOTEL_CONFIG.rooms.plusFrom),
    [HotelQueryParam.Category]: criteria.category,
  };
  return dropEmptyParams(query);
}
