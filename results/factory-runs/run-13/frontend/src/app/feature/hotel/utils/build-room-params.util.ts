import { HOTEL_CONFIG } from '../hotel.config';
import type { RoomSearchCriteria } from '../models/rooms.model';
import { formatRoomsBucket } from './format-rooms-bucket.util';

type ParamValue = string | number;

/** The API's query for the rooms free for a stay (BKG-RES-001): the dates, the guests and the bucket of rooms and the category only when chosen, `size` always. */
export function buildRoomParams(
  criteria: RoomSearchCriteria,
  stay: { checkIn: string; checkOut: string }
): Record<string, ParamValue> {
  const params: Record<string, ParamValue> = {
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    guests: criteria.guests,
    size: HOTEL_CONFIG.roomsSize,
  };
  if (criteria.rooms !== null)
    params['rooms'] = formatRoomsBucket(criteria.rooms, HOTEL_CONFIG.rooms.plusFrom);
  if (criteria.category) params['category'] = criteria.category;
  return params;
}
