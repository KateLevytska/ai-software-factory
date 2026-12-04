import type { DeskCriteria, DeskFilterModel } from '../models/desk.model';

/**
 * The filter's fields as the URL's filter fills them. A booking opened from its notification names
 * no hotel in the URL, so the hotel that holds it (`openedHotelId`, once it is read) fills the
 * hotel field (UC-14).
 */
export function buildDeskFilterModel(
  criteria: DeskCriteria,
  openedHotelId: string | null = null
): DeskFilterModel {
  return {
    stay: criteria.stay,
    hotelId: criteria.hotelId ?? openedHotelId,
    roomId: criteria.roomId,
    statuses: [...criteria.statuses],
    guest: criteria.guest,
  };
}
