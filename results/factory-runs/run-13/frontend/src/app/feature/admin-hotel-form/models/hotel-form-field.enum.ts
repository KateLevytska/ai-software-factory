/** The fields of the hotel's form the server may refuse (422), as the API names them. */
export enum HotelFormField {
  Name = 'name',
  City = 'city',
  Country = 'country',
  Stars = 'stars',
  Description = 'description',
  TimeZone = 'timeZone',
  CheckInTime = 'checkInTime',
  MapLink = 'mapLink',
  Amenities = 'amenities',
  ReceptionistIds = 'receptionistIds',
}
