import { Type, type Static } from '@sinclair/typebox';
import { Amenity } from '../../core/amenity.ts';
import { HotelPageFields, HotelHeading } from '../../core/hotel-schema.ts';
import { LongTextField, ShortTextField } from '../../core/formats.ts';
import { IdText } from '../../core/ids.ts';
import { MAX_MAP_LINK_LENGTH } from '../../core/map-links.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { Photo, PhotoIdsField } from '../../core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';

/** A hotel's stars are on the scale of the ratings, 1–5 (BKG-RES-001, `fields.ratingMin`–`fields.ratingMax`). */
const { ratingMin: STARS_MIN, ratingMax: STARS_MAX } = PRODUCT_CONFIG.fields;

/** A bound on a request's list of receptionists (BE-ERR-02): a hotel with more has made a mistake. */
const MAX_LIST_ITEMS = 100;

/** The longest a time zone's name is (`America/Argentina/ComodRivadavia`); a longer text is none. */
const MAX_ZONE_LENGTH = 64;
/** The hour and minute of a clock time: `9:30` and `09:30`. */
const CLOCK_TIME_PATTERN = '^([01]?\\d|2[0-3]):[0-5]\\d$';

/** The contract's HotelSave: every field of the hotel's form; the photos and receptionists are named by id. */
export const HotelSave = Type.Object(
  {
    name: ShortTextField,
    city: ShortTextField,
    country: ShortTextField,
    stars: Type.Integer({ minimum: STARS_MIN, maximum: STARS_MAX }),
    description: LongTextField,
    amenities: Type.Array(Type.Enum(Amenity), {
      uniqueItems: true,
      maxItems: Object.values(Amenity).length,
    }),
    timeZone: Type.String({ minLength: 1, maxLength: MAX_ZONE_LENGTH }),
    checkInTime: Type.String({ pattern: CLOCK_TIME_PATTERN, description: 'HH:MM' }),
    mapLink: Type.String({ minLength: 1, pattern: '\\S', maxLength: MAX_MAP_LINK_LENGTH }),
    receptionistIds: Type.Array(IdText, { uniqueItems: true, maxItems: MAX_LIST_ITEMS }),
    photoIds: PhotoIdsField,
  },
  { additionalProperties: false }
);
export type HotelSave = Static<typeof HotelSave>;

export const Receptionist = Type.Object({
  id: Type.String(),
  firstName: Type.String(),
  lastName: Type.String(),
  email: Type.String(),
  hotelIds: Type.Array(Type.String(), { description: 'The hotels they serve now' }),
});
export type Receptionist = Static<typeof Receptionist>;

export const AdminHotel = Type.Object({
  ...HotelPageFields,
  receptionists: Type.Array(Receptionist),
  photos: Type.Array(Photo),
});
export type AdminHotel = Static<typeof AdminHotel>;

/** What the list's search matches: part of a name or a city, or of a name or an e-mail. */
const SearchField = Type.Optional(
  Type.String({ maxLength: ShortTextField.maxLength, description: 'Part of the name or the city' })
);

export const HotelListQuery = Type.Object(
  { query: SearchField, ...PageFields },
  { additionalProperties: false }
);
export type HotelListQuery = Static<typeof HotelListQuery>;

export const ReceptionistListQuery = Type.Object(
  {
    query: Type.Optional(
      Type.String({
        maxLength: ShortTextField.maxLength,
        description: 'Part of the name or the e-mail',
      })
    ),
    ...PageFields,
  },
  { additionalProperties: false }
);
export type ReceptionistListQuery = Static<typeof ReceptionistListQuery>;

export const AdminHotelRow = Type.Object({
  ...HotelHeading,
  roomsCount: Type.Integer(),
  photo: Type.Optional(Photo),
});
export type AdminHotelRow = Static<typeof AdminHotelRow>;

export const AdminHotelPage = PageOf(AdminHotelRow);
export const ReceptionistPage = PageOf(Receptionist);
