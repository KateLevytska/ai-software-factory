/** The fields of the room's form the server may refuse (422), as the API names them. */
export enum RoomFormField {
  Name = 'name',
  Category = 'category',
  RoomsCount = 'roomsCount',
  Capacity = 'capacity',
  Area = 'area',
  Features = 'features',
  Description = 'description',
  PricePerNight = 'pricePerNight',
}
