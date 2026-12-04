/**
 * API paths of a hotel's page, written as the ApiContract writes them; the services build the URL
 * only from these with `buildApiPath`, and the app's interceptor adds the base URL (FE-DATA-02, FE-DATA-04).
 */
export enum HotelEndpoint {
  Item = '/hotels/{hotelId}',
  Rooms = '/hotels/{hotelId}/rooms',
}
