/**
 * API paths of the bookings area, as the ApiContract writes them (FE-DATA-02): one area, one enum,
 * read by the list, the change form, the cancellation and the booking of a room.
 */
export enum BookingEndpoint {
  List = '/bookings',
  Item = '/bookings/{bookingId}',
  Cancel = '/bookings/{bookingId}/cancel',
  Review = '/bookings/{bookingId}/review',
  Hotels = '/bookings/{bookingId}/available-hotels',
  Rooms = '/bookings/{bookingId}/available-rooms',
}
