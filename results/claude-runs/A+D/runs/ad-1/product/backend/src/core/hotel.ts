// The closed lists a hotel and a room are described by (BKG-RES-001, DEF-FORM-01): the catalog shows
// them and the admin's forms choose from them; the server refuses any other value.
import { Type } from '@sinclair/typebox';
import { PRODUCT_CONFIG } from './product.config.ts';
import { allowNull, OptionalText } from './validation.ts';

/** What the API answers for a hotel or a room it does not have. */
export const NOT_FOUND_TEXTS = {
  hotel: 'There is no such hotel.',
  room: 'There is no such room.',
} as const;

/** How many hotels a receptionist works at (`domain.staff.hotelsPerReceptionist`, BKG-STAFF-001). */
export enum HotelsPerReceptionist {
  One = 'one',
  Many = 'many',
}

/** A hotel's amenities; the client words and draws each. */
export enum Amenity {
  Wifi = 'wifi',
  Parking = 'parking',
  Breakfast = 'breakfast',
  Restaurant = 'restaurant',
  Pool = 'pool',
  Spa = 'spa',
  Gym = 'gym',
  Pets = 'pets',
  Transfer = 'transfer',
}

/** How a hotel is named on a card (BKG-RES-002). */
export const HOTEL_NAME_FIELDS = {
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  country: Type.String(),
  stars: Type.Integer(),
};

/** What every answer about a hotel says of it (BKG-RES-001). */
export const HOTEL_FIELDS = {
  ...HOTEL_NAME_FIELDS,
  description: Type.String(),
  amenities: Type.Array(Type.Enum(Amenity)),
};

/** Where a hotel is: its zone and its place on the map (BKG-INV-004, DEF-FORM-02). */
export const PLACE_FIELDS = {
  timeZone: Type.String(),
  mapLink: OptionalText,
  latitude: allowNull(Type.Number()),
  longitude: allowNull(Type.Number()),
};

/** A room's feature: one of the product's `domain.roomFeatures`, its one home. */
export const RoomFeature = Type.Union(
  PRODUCT_CONFIG.domain.roomFeatures.map(feature => Type.Literal(feature))
);
