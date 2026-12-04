import { Type, type Static } from '@sinclair/typebox';
import { Amenity } from '../../core/amenity.ts';
import { ShortTextField } from '../../core/formats.ts';
import { HotelHeading, HotelPageFields } from '../../core/hotel-schema.ts';
import { UUID_PATTERN } from '../../core/ids.ts';
import { Money, PriceBoundField } from '../../core/money.ts';
import { StaySearchFields } from '../../core/offer-schema.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { Photo } from '../../core/photo-schema.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RoomCategory } from '../../core/room-category.ts';
import { GuestsField, StayDateField } from '../../core/stay.ts';

const { roomsBuckets } = PRODUCT_CONFIG.domain.stay;

/** The buckets of `domain.stay.roomsBuckets` (`1`, `2`, `3+`): a list of the product's variables, so not an enum of the code. */
const RoomsBucketField = Type.Unsafe<string>({ type: 'string', enum: [...roomsBuckets] });

/** The score of a hotel and how many ratings it is of: `null` until a review has a rating (BKG-REV-001). */
const ScoreFields = {
  score: Type.Union([Type.Number(), Type.Null()]),
  reviewCount: Type.Union([Type.Integer(), Type.Null()]),
};

/** The contract's HotelDetails: what a visitor sees on the hotel's page. */
export const HotelDetails = Type.Object({
  ...HotelPageFields,
  photos: Type.Array(Photo, { description: 'The first is the cover' }),
  ...ScoreFields,
  categories: Type.Array(Type.Enum(RoomCategory), { description: "Of the hotel's own rooms" }),
});
export type HotelDetails = Static<typeof HotelDetails>;

/** The query of the free rooms (the contract's CheckIn, CheckOut, Guests, `rooms`, `category`, Page, ListSize). */
export const FreeRoomsQuery = Type.Object(
  {
    ...StaySearchFields,
    rooms: Type.Optional(RoomsBucketField),
    category: Type.Optional(Type.Enum(RoomCategory)),
  },
  { additionalProperties: false }
);
export type FreeRoomsQuery = Static<typeof FreeRoomsQuery>;

/** The contract's HotelSort: `field,direction`, popularity first; then by name, then by id. */
export enum HotelSort {
  PopularityDesc = 'popularity,desc',
  PriceAsc = 'price,asc',
  PriceDesc = 'price,desc',
}

/** The largest page of the hotels list (the contract's `size`, 1–50). */
const HOTELS_PAGE_LIMIT = 50;

/** The query of the hotels search (the contract's `searchHotels`): every field optional, none besides these is known. */
export const HotelSearchQuery = Type.Object(
  {
    city: Type.Optional(ShortTextField),
    // A text that is no uuid is a 422 here: PostgreSQL would refuse it as a `uuid` (22P02, BE-ERR-02).
    hotelId: Type.Optional(Type.String({ pattern: UUID_PATTERN, description: 'One hotel' })),
    checkIn: Type.Optional(StayDateField),
    checkOut: Type.Optional(StayDateField),
    guests: Type.Optional(GuestsField),
    priceFrom: Type.Optional(PriceBoundField),
    priceTo: Type.Optional(PriceBoundField),
    amenities: Type.Optional(
      Type.Array(Type.Enum(Amenity), { maxItems: Object.values(Amenity).length })
    ),
    sort: Type.Optional(Type.Enum(HotelSort)),
    page: PageFields.page,
    size: Type.Optional(
      Type.Integer({
        minimum: 1,
        maximum: HOTELS_PAGE_LIMIT,
        default: PRODUCT_CONFIG.domain.pages.hotels,
      })
    ),
  },
  { additionalProperties: false }
);
export type HotelSearchQuery = Static<typeof HotelSearchQuery>;

/** The contract's HotelCard: a hotel that can be booked, with the price of its cheapest room that fits the search. */
export const HotelCard = Type.Object({
  ...HotelHeading,
  photo: Type.Optional(Photo),
  amenities: Type.Array(Type.Enum(Amenity), { description: 'At most two' }),
  priceFrom: Money,
  ...ScoreFields,
});
export type HotelCard = Static<typeof HotelCard>;

export const HotelCardPage = PageOf(HotelCard);
export type HotelCardPage = Static<typeof HotelCardPage>;

/** The contract's DestinationKind: a city, then the hotels, to choose a destination from. */
export enum DestinationKind {
  City = 'CITY',
  Hotel = 'HOTEL',
}

/** The query of the destinations: part of the name of a city or a hotel, and the page. */
export const DestinationQuery = Type.Object(
  {
    query: Type.Optional(Type.String({ maxLength: PRODUCT_CONFIG.fields.shortTextMaxLength })),
    ...PageFields,
  },
  { additionalProperties: false }
);
export type DestinationQuery = Static<typeof DestinationQuery>;

/** The contract's Destination: a city, or one hotel with its city. */
export const Destination = Type.Object({
  kind: Type.Enum(DestinationKind),
  name: Type.String({ description: 'The city or the hotel' }),
  city: Type.String(),
  hotelId: Type.Optional(Type.String({ description: 'Of a hotel' })),
});
export type Destination = Static<typeof Destination>;

export const DestinationPage = PageOf(Destination);
export type DestinationPage = Static<typeof DestinationPage>;

/** The largest number of popular hotels (the contract's `limit`, 1–12). */
const POPULAR_LIMIT_MAX = 12;

/** The query of the popular hotels: `limit` only, `domain.pages.popularHotels` when it is left out. */
export const PopularQuery = Type.Object(
  {
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: POPULAR_LIMIT_MAX })),
  },
  { additionalProperties: false }
);
export type PopularQuery = Static<typeof PopularQuery>;

/** The contract's PopularHotel: a hotel of the home page with the rooms free tonight; its popularity is not shown. */
const PopularHotel = Type.Object({
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  stars: Type.Integer(),
  photo: Type.Optional(Photo),
  freeRoomsTonight: Type.Integer({ minimum: 0 }),
});

export const PopularHotelList = Type.Object({ items: Type.Array(PopularHotel) });
export type PopularHotelList = Static<typeof PopularHotelList>;
