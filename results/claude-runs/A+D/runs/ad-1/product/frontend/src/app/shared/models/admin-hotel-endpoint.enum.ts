/** The admin's hotels, rooms and staff API paths (FE-DATA-02, BKG-RES-003). */
export enum AdminHotelEndpoint {
  Hotels = '/admin/hotels',
  Hotel = '/admin/hotels/{id}',
  HotelRooms = '/admin/hotels/{id}/rooms',
  Room = '/admin/rooms/{id}',
  Staff = '/admin/staff',
}
