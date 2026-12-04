/**
 * API paths of the front desk, written as the ApiContract writes them; services build a URL only
 * from these with buildApiPath, and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum DeskEndpoint {
  Bookings = '/desk/bookings',
  Booking = '/desk/bookings/{bookingId}',
  Hotels = '/desk/hotels',
  Confirm = '/desk/bookings/{bookingId}/confirm',
  RequestCall = '/desk/bookings/{bookingId}/request-call',
  Reject = '/desk/bookings/{bookingId}/reject',
  Cancel = '/desk/bookings/{bookingId}/cancel',
  Rooms = '/desk/bookings/{bookingId}/available-rooms',
}
