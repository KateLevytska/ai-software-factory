import { Amenity } from '@shared/api/generated/api-models';

/** The amenities among `values` (a text, several texts or nothing), each once, in the order of the closed list; what is not of it is dropped. */
export function listAmenities(values: string | readonly string[] | undefined): Amenity[] {
  const texts = typeof values === 'string' ? [values] : (values ?? []);
  return Object.values(Amenity).filter(amenity => texts.includes(amenity));
}
