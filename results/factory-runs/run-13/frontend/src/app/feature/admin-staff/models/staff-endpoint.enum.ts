/**
 * API paths of the staff page, written as the ApiContract writes them; the service builds a URL only
 * from these and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04). `Hotels` is the
 * admin's hotels list, read here to choose a receptionist's hotel.
 */
export enum StaffEndpoint {
  List = '/admin/staff',
  Block = '/admin/staff/block',
  Unblock = '/admin/staff/unblock',
  Archive = '/admin/staff/archive',
  Hotels = '/admin/hotels',
}
