/** A destination of the search as one value of its field: `city:Київ` or `hotel:<id>`; '' is any. */
export function encodeDestination(destination: { city?: string; hotelId?: string }): string {
  if (destination.hotelId) return `hotel:${destination.hotelId}`;
  return destination.city ? `city:${destination.city}` : '';
}
