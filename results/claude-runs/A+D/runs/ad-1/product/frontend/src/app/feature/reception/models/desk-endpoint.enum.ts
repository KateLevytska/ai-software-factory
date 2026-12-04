/** The front desk's API paths (FE-DATA-02, BKG-DESK-001). */
export enum DeskEndpoint {
  Bookings = '/desk/bookings',
  Booking = '/desk/bookings/{id}',
  Confirm = '/desk/bookings/{id}/confirm',
  RequestCall = '/desk/bookings/{id}/request-call',
  Reject = '/desk/bookings/{id}/reject',
  Cancel = '/desk/bookings/{id}/cancel',
  ChangeOptions = '/desk/bookings/{id}/room-options',
  Rooms = '/desk/rooms',
  RoomOptions = '/desk/room-options',
}
