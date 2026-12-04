import { PRODUCT_CONFIG } from '@core/config/product.config';
import { readStayRange } from '@shared/utils/read-stay-range.util';
import { HotelQueryParam } from '../models/hotel-query-param.enum';
import { toRoomCategory } from './to-room-category.util';
import type { RawRoomQuery, RoomSearchCriteria, RoomsLimits } from '../models/rooms.model';

const PLUS = '+';

const readText = (raw: RawRoomQuery, param: HotelQueryParam): string | null =>
  raw[param]?.trim() || null;

const readCount = (raw: RawRoomQuery, param: HotelQueryParam): number | null => {
  const count = Number(readText(raw, param)?.replace(PLUS, ''));
  return Number.isFinite(count) && readText(raw, param) !== null ? Math.trunc(count) : null;
};

/**
 * What the page's URL asks (AC-3): the same address always reads as the same search. A value that
 * means nothing — a stranger's category, a day written wrongly, one date without the other — is left
 * out; the guests out of their range are kept, for the form and the API to refuse at their field.
 */
export function readRoomSearch(raw: RawRoomQuery, limits: RoomsLimits): RoomSearchCriteria {
  const checkIn = readText(raw, HotelQueryParam.CheckIn);
  const checkOut = readText(raw, HotelQueryParam.CheckOut);
  const rooms = readCount(raw, HotelQueryParam.Rooms);
  const category = readText(raw, HotelQueryParam.Category);
  return {
    stay: readStayRange(checkIn, checkOut),
    guests: readCount(raw, HotelQueryParam.Guests) ?? PRODUCT_CONFIG.domain.stay.guestsMin,
    rooms: rooms !== null && rooms >= limits.min && rooms <= limits.max ? rooms : null,
    category: toRoomCategory(category),
  };
}
