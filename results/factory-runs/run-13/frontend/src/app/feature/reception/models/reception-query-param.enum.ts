import { BookingLinkParam } from '@shared/models/booking-link-param.enum';

/** The names of the desk's filter in the page's URL; the API's own parameters are the same words (BKG-DESK-001). */
export enum ReceptionQueryParam {
  From = BookingLinkParam.From,
  To = BookingLinkParam.To,
  HotelId = 'hotelId',
  RoomId = 'roomId',
  Status = 'status',
  Guest = 'guest',
  Page = 'page',
  /** A booking opened from its notification: the list shows only it. */
  BookingId = BookingLinkParam.BookingId,
}
