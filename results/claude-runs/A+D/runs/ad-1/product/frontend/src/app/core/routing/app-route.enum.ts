/** Route paths of the app; every link and redirect uses these (FE-ROUTE-02, FE-CQ-01). */
export enum AppRoute {
  Home = '',
  Login = 'login',
  Register = 'register',
  ConfirmEmail = 'confirm-email',
  ForgotPassword = 'forgot-password',
  Invitation = 'invitation',
  Hotels = 'hotels',
  HotelDetails = 'hotels/:id',
  Profile = 'profile',
  Reception = 'reception',
  AdminHotels = 'admin/hotels',
  AdminHotelNew = 'admin/hotels/new',
  AdminHotelEdit = 'admin/hotels/:id',
  AdminStaff = 'admin/staff',
  AdminReports = 'admin/reports',
}
