/** Route paths of the app; every link and redirect uses these (FE-ROUTE-02, FE-CQ-01). */
export enum AppRoute {
  Home = '',
  Login = 'login',
  Register = 'register',
  /** The reset of a forgotten password: its screen task adds the page. */
  PasswordReset = 'password-reset',
  /** The acceptance of a staff invitation. */
  Invitation = 'invitation',
  /** The hotels list, open to everyone: its screen task adds the page. */
  Hotels = 'hotels',
  /** One hotel's page, open to everyone: its rooms are searched there. */
  HotelDetails = 'hotels/:hotelId',
  Profile = 'profile',
  /** The front desk: the receptionist's own area. */
  Reception = 'reception',
  /** The change form of a booking at the front desk: the hotel is fixed. */
  ReceptionChange = 'reception/bookings/:bookingId/change',
  /** The change form of one of the customer's bookings. */
  BookingChange = 'profile/bookings/:bookingId/change',
  /** The admin's own area: the hotels list. */
  AdminHotels = 'admin/hotels',
  /** The form of a new hotel: its screen task adds the page. */
  AdminHotelNew = 'admin/hotels/new',
  /** The form of an existing hotel: the same page, with the hotel's id. */
  AdminHotelEdit = 'admin/hotels/:hotelId',
  /** The rooms of one hotel: the admin's list. */
  AdminHotelRooms = 'admin/hotels/:hotelId/rooms',
  /** The form of a new room of the hotel. */
  AdminRoomNew = 'admin/hotels/:hotelId/rooms/new',
  /** The form of an existing room: the same page, with the room's id. */
  AdminRoomEdit = 'admin/rooms/:roomId',
  /** The admin's staff accounts. */
  AdminStaff = 'admin/staff',
  /** The admin's reports. */
  AdminReports = 'admin/reports',
  /** The gallery of the design system's components: in no menu. */
  DesignSystem = 'design-system',
  /** The page of an unknown address: the router's wildcard. */
  NotFound = '**',
}
