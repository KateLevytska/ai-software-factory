// The admin's hotels and rooms (BKG-RES-003): closed lists chosen, the zone from the server's list,
// the Google Maps link read into coordinates, the receptionists assigned, photos saved with the record.
import { Type, type Static } from '@sinclair/typebox';
import { Amenity, HOTEL_FIELDS, PLACE_FIELDS, RoomFeature } from '../../core/hotel.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { allowNull, Guests, LongText, Money, ShortText, Uuid } from '../../core/validation.ts';

const TOP_STARS = 5;
const MAX_PHOTOS = 20;
const MAX_ROOMS_IN_UNIT = 20;
const MAX_AREA_M2 = 10_000;
const MAX_LINK_LENGTH = 2048;

const PhotoKeys = Type.Array(Type.String({ pattern: '^[a-z0-9]+\\.[a-z0-9]+$' }), {
  maxItems: MAX_PHOTOS,
  uniqueItems: true,
  description: 'Photos in order, the first the cover: keys of POST /uploads.',
});

export const Photo = Type.Object({ key: Type.String(), url: Type.String() });

export type Photo = Static<typeof Photo>;

export const HotelInput = Type.Object({
  name: ShortText,
  city: ShortText,
  country: ShortText,
  stars: Type.Integer({ minimum: 1, maximum: TOP_STARS }),
  description: LongText,
  amenities: Type.Array(Type.Enum(Amenity), { uniqueItems: true }),
  timeZone: Type.String({ minLength: 1 }),
  checkInTime: Type.String({
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    default: PRODUCT_CONFIG.domain.stay.checkInTime,
  }),
  mapLink: allowNull(Type.String({ maxLength: MAX_LINK_LENGTH })),
  receptionistIds: Type.Array(Uuid, { uniqueItems: true }),
  photos: PhotoKeys,
});
export type HotelInput = Static<typeof HotelInput>;

export const AdminHotel = Type.Object({
  ...HOTEL_FIELDS,
  ...PLACE_FIELDS,
  checkInTime: Type.String(),
  receptionistIds: Type.Array(Type.String()),
  photos: Type.Array(Photo),
  roomCount: Type.Integer(),
});
export type AdminHotel = Static<typeof AdminHotel>;

export const AdminHotels = Type.Object({ items: Type.Array(AdminHotel) });

export const RoomInput = Type.Object({
  name: ShortText,
  category: ShortText,
  rooms: Type.Integer({ minimum: 1, maximum: MAX_ROOMS_IN_UNIT }),
  capacity: Guests,
  size: Type.Integer({ minimum: 1, maximum: MAX_AREA_M2 }),
  features: Type.Array(RoomFeature, { uniqueItems: true }),
  description: Type.String({ maxLength: PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength }),
  pricePerNight: Money,
  photos: PhotoKeys,
});
export type RoomInput = Static<typeof RoomInput>;

export const AdminRoom = Type.Object({
  id: Type.String(),
  hotelId: Type.String(),
  name: Type.String(),
  category: Type.String(),
  rooms: Type.Integer(),
  capacity: Type.Integer(),
  size: Type.Integer(),
  features: Type.Array(RoomFeature),
  description: Type.String(),
  pricePerNight: Type.String(),
  currency: Type.String(),
  photos: Type.Array(Photo),
});
export type AdminRoom = Static<typeof AdminRoom>;

export const AdminRooms = Type.Object({ items: Type.Array(AdminRoom) });
