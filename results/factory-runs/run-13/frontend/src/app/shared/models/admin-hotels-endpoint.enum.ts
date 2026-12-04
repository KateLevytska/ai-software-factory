/**
 * API paths of the admin's hotels, written as the ApiContract writes them (`/admin/hotels/{hotelId}`):
 * the list and the hotel's form read the same ones, so the enum is shared. A service builds a URL only
 * from these with buildApiPath, and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum AdminHotelsEndpoint {
  List = '/admin/hotels',
  Item = '/admin/hotels/{hotelId}',
  Receptionists = '/admin/receptionists',
}
