// What a hotel is as the API answers it, shared by its public page and the admin's form (BKG-RES-001, BKG-RES-003).
import { Type, type Static, type TObject } from '@sinclair/typebox';
import type { Selectable } from 'kysely';
import { Amenity } from './amenity.ts';
import { formatClockTime } from './clock-time.ts';
import type { Database } from './db-schema.ts';
import { IdText } from './ids.ts';

export const HotelParams = Type.Object({ hotelId: IdText }, { additionalProperties: false });
export type HotelParams = Static<typeof HotelParams>;

/** What a hotel is called and where: the first fields of its page, its form and a row of the admin's list. */
export const HotelHeading = {
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  country: Type.String(),
  stars: Type.Integer(),
};

/** The fields of the hotel's own row, as the contract names them. */
export const HotelPageFields = {
  ...HotelHeading,
  description: Type.String(),
  amenities: Type.Array(Type.Enum(Amenity)),
  timeZone: Type.String(),
  checkInTime: Type.String({ description: 'HH:MM' }),
  mapLink: Type.String(),
  location: Type.Object({ latitude: Type.Number(), longitude: Type.Number() }),
};

export type HotelValues = Static<TObject<typeof HotelPageFields>>;

/** The values of `HotelPageFields` of a hotel's row. */
export function describeHotel(hotel: Selectable<Database['hotels']>): HotelValues {
  return {
    id: hotel.id,
    name: hotel.name,
    city: hotel.city,
    country: hotel.country,
    stars: hotel.stars,
    description: hotel.description,
    amenities: hotel.amenities as Amenity[],
    timeZone: hotel.time_zone,
    checkInTime: formatClockTime(hotel.check_in_time),
    mapLink: hotel.map_link,
    location: { latitude: hotel.latitude, longitude: hotel.longitude },
  };
}
