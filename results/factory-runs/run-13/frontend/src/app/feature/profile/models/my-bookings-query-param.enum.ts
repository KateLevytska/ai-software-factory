import { BookingLinkParam } from '@shared/models/booking-link-param.enum';

/** The query of `/profile` that the bookings section reads and writes. */
export enum MyBookingsQueryParam {
  Tab = BookingLinkParam.Tab,
  Page = 'page',
  BookingId = BookingLinkParam.BookingId,
}
