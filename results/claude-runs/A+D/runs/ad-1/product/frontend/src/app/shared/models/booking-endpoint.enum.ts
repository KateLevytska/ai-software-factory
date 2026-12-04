/** A customer's booking API paths (FE-DATA-02). */
export enum BookingEndpoint {
  Bookings = '/bookings',
  Booking = '/bookings/{id}',
  Cancel = '/bookings/{id}/cancel',
  Review = '/bookings/{id}/review',
  HotelOptions = '/bookings/{id}/hotel-options',
  RoomOptions = '/bookings/{id}/room-options',
}
