const CITY = 'city:';
const HOTEL = 'hotel:';

/** The destination field's value as the API's parameters. */
export function decodeDestination(value: string): { city?: string; hotelId?: string } {
  if (value.startsWith(HOTEL)) return { hotelId: value.slice(HOTEL.length) };
  return value.startsWith(CITY) ? { city: value.slice(CITY.length) } : {};
}
