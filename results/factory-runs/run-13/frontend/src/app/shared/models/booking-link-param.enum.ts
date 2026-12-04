/** The names of the query that `/profile` and `/reception` read a booking by: the pages' own query enums and the notifications' links all use these, so none can drift. */
export enum BookingLinkParam {
  Tab = 'tab',
  BookingId = 'bookingId',
  From = 'from',
  To = 'to',
}
