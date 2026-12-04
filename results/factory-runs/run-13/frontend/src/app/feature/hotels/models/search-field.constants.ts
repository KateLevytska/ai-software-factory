import { SearchField } from './search-field.enum';

/** The field of the search each parameter of the API belongs to (a 422 names a parameter, AC-4); the others — sort, page, size, amenities — have no field of their own. */
export const SEARCH_FIELD_BY_PARAM: Readonly<Record<string, SearchField>> = {
  city: SearchField.Destination,
  hotelId: SearchField.Destination,
  checkIn: SearchField.Dates,
  checkOut: SearchField.Dates,
  guests: SearchField.Guests,
  priceFrom: SearchField.Price,
  priceTo: SearchField.Price,
};
