/**
 * API paths of the admin's rooms, written as the ApiContract writes them: the hotel's list of rooms
 * (`GET`, `POST`) and one room (`GET`, `PUT`, `DELETE`). The list and the room's form read the same
 * ones, so the enum is shared (FE-DATA-02, FE-DATA-04).
 */
export enum AdminRoomsEndpoint {
  List = '/admin/hotels/{hotelId}/rooms',
  Item = '/admin/rooms/{roomId}',
}
