import { HotelInput } from '@shared/api/generated/api-models';
import { HotelFormValue } from '../models/hotel-form-value.model';

/** What the save sends: the fields trimmed, no link as null, the photos named in their order. */
export function toHotelInput(value: HotelFormValue, photos: readonly string[]): HotelInput {
  return {
    ...value,
    name: value.name.trim(),
    city: value.city.trim(),
    country: value.country.trim(),
    description: value.description.trim(),
    mapLink: value.mapLink.trim() || null,
    photos: [...photos],
  };
}
