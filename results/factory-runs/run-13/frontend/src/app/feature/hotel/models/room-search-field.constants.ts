import { RoomSearchField } from './room-search-field.enum';

/** The field of the search each parameter of the API belongs to (a 422 names a parameter, AC-5); page and size have no field of their own. */
export const ROOM_FIELD_BY_PARAM: Readonly<Record<string, RoomSearchField>> = {
  checkIn: RoomSearchField.Dates,
  checkOut: RoomSearchField.Dates,
  guests: RoomSearchField.Guests,
  rooms: RoomSearchField.Rooms,
  category: RoomSearchField.Category,
};
