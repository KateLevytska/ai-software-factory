// What every visitor reads: destinations, the hotels list, popular hotels, a hotel and its free rooms
// (BKG-HOME-001, BKG-RES-001, BKG-RES-002).
import { Type, type Static } from '@sinclair/typebox';
import { Amenity, HOTEL_FIELDS, HOTEL_NAME_FIELDS, PLACE_FIELDS } from '../../core/hotel.ts';
import { RoomOffer } from '../../core/room-offer.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import {
  allowNull,
  createPageSchema,
  createPagingQuery,
  Guests,
  IsoDate,
  Money,
  OptionalText,
  ShortText,
  Uuid,
} from '../../core/validation.ts';

const { stay, pages } = PRODUCT_CONFIG.domain;

/** The hotels list's orders (BKG-RES-002), the reference's `field,direction`. */
export enum HotelSort {
  PopularityDesc = 'popularity,desc',
  PopularityAsc = 'popularity,asc',
  PriceAsc = 'price,asc',
  PriceDesc = 'price,desc',
}

/** "3 and more" rooms in a unit is the last bucket (`domain.stay.roomsBuckets`). */
export const ROOMS_OPEN_ENDED = stay.roomsBuckets.length;

const Score = allowNull(Type.Number());
const ReviewCount = allowNull(Type.Integer({ minimum: 0 }));
const PhotoUrl = OptionalText;
const MAX_POPULAR = 12;

export const Destinations = Type.Object({
  cities: Type.Array(Type.String()),
  hotels: Type.Array(Type.Object({ id: Type.String(), name: Type.String(), city: Type.String() })),
});
export type Destinations = Static<typeof Destinations>;

export const PopularQuery = Type.Object(
  {
    limit: Type.Integer({ minimum: 1, maximum: MAX_POPULAR, default: pages.popularHotels }),
  },
  { additionalProperties: false }
);
export type PopularQuery = Static<typeof PopularQuery>;

export const PopularHotel = Type.Object({
  id: Type.String(),
  name: Type.String(),
  city: Type.String(),
  stars: Type.Integer(),
  photoUrl: PhotoUrl,
  freeRoomsTonight: Type.Integer({ minimum: 0 }),
});
export type PopularHotel = Static<typeof PopularHotel>;

export const PopularHotels = Type.Object({ items: Type.Array(PopularHotel) });

export const HotelsQuery = Type.Object(
  {
    city: Type.Optional(ShortText),
    hotelId: Type.Optional(Uuid),
    checkIn: Type.Optional(IsoDate),
    checkOut: Type.Optional(IsoDate),
    guests: Type.Optional(Guests),
    priceMin: Type.Optional(Money),
    priceMax: Type.Optional(Money),
    amenities: Type.Optional(Type.Array(Type.Enum(Amenity), { uniqueItems: true })),
    sort: Type.Enum(HotelSort, { default: HotelSort.PopularityDesc }),
    ...createPagingQuery(pages.hotels),
  },
  { additionalProperties: false }
);
export type HotelsQuery = Static<typeof HotelsQuery>;

export const HotelListItem = Type.Object({
  ...HOTEL_NAME_FIELDS,
  coverPhotoUrl: PhotoUrl,
  score: Score,
  reviewCount: ReviewCount,
  amenities: Type.Array(Type.Enum(Amenity)),
  priceFrom: Type.String(),
  currency: Type.String(),
});
export type HotelListItem = Static<typeof HotelListItem>;

export const HotelPage = createPageSchema(HotelListItem);
export type HotelPage = Static<typeof HotelPage>;

export const HotelDetails = Type.Object({
  ...HOTEL_FIELDS,
  photos: Type.Array(Type.String()),
  ...PLACE_FIELDS,
  score: Score,
  reviewCount: ReviewCount,
});
export type HotelDetails = Static<typeof HotelDetails>;

export const RoomOffersQuery = Type.Object(
  {
    checkIn: IsoDate,
    checkOut: IsoDate,
    guests: Guests,
    rooms: Type.Optional(Type.Integer({ minimum: 1, maximum: ROOMS_OPEN_ENDED })),
    category: Type.Optional(ShortText),
  },
  { additionalProperties: false }
);
export type RoomOffersQuery = Static<typeof RoomOffersQuery>;

export const RoomOffers = Type.Object({
  items: Type.Array(RoomOffer),
  categories: Type.Array(Type.String()),
});
export type RoomOffers = Static<typeof RoomOffers>;
