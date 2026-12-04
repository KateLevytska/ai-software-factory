// A customer's bookings: book, read, change, cancel, review (BKG-LC-001/002, BKG-AUTH-001, BKG-REV-001).
import { Type, type Static } from '@sinclair/typebox';
import { STAY_FIELDS } from '../../core/booking.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RoomOffer } from '../../core/room-offer.ts';
import {
  allowNull,
  createPageSchema,
  createPagingQuery,
  Guests,
  IsoDate,
  OptionalText,
  Phone,
  ShortText,
  Uuid,
} from '../../core/validation.ts';

const { pages, reviews } = PRODUCT_CONFIG.domain;
const { ratingMin, ratingMax } = PRODUCT_CONFIG.fields;

/** The tabs of My bookings (booking-status-display). */
export enum BookingTab {
  Upcoming = 'upcoming',
  Past = 'past',
  Cancelled = 'cancelled',
}

export const BookingInput = Type.Object({
  roomId: Uuid,
  checkIn: IsoDate,
  checkOut: IsoDate,
  guests: Guests,
  /** Asked when the customer's account has no phone (the owner's decision). */
  phone: Type.Optional(Phone),
});
export type BookingInput = Static<typeof BookingInput>;

export const Booking = Type.Object({
  id: Type.String(),
  ...STAY_FIELDS,
  city: Type.String(),
  country: Type.String(),
  photoUrl: OptionalText,
  /** When the front desk confirmed, rejected or asked to call. */
  decidedAt: allowNull(Type.String({ format: 'date-time' })),
  createdAt: Type.String({ format: 'date-time' }),
  pricePerNight: Type.String(),
  totalPrice: Type.String(),
  currency: Type.String(),
  /** Change and cancel are still allowed (BKG-LC-002). */
  canChange: Type.Boolean(),
  /** A review was left (BKG-REV-001). */
  hasReview: Type.Boolean(),
  /** A review may be left now: completed, without one (BKG-REV-001). */
  canReview: Type.Boolean(),
});
export type Booking = Static<typeof Booking>;

export const BookingPage = createPageSchema(Booking);
export type BookingPage = Static<typeof BookingPage>;

export const BookingsQuery = Type.Object(
  {
    tab: Type.Enum(BookingTab, { default: BookingTab.Upcoming }),
    ...createPagingQuery(pages.hotels),
  },
  { additionalProperties: false }
);
export type BookingsQuery = Static<typeof BookingsQuery>;

export const ReviewInput = Type.Object({
  rating: Type.Optional(Type.Integer({ minimum: ratingMin, maximum: ratingMax })),
  comment: Type.Optional(Type.String({ maxLength: reviews.commentMaxLength })),
});
export type ReviewInput = Static<typeof ReviewInput>;

export const Review = Type.Object({
  id: Type.String(),
  bookingId: Type.String(),
  rating: allowNull(Type.Integer()),
  comment: OptionalText,
  createdAt: Type.String({ format: 'date-time' }),
});
export type Review = Static<typeof Review>;

export const HotelChoicesQuery = Type.Object(
  { city: ShortText, checkIn: IsoDate, checkOut: IsoDate, guests: Guests },
  { additionalProperties: false }
);
export type HotelChoicesQuery = Static<typeof HotelChoicesQuery>;

export const HotelChoices = Type.Object({
  items: Type.Array(Type.Object({ id: Type.String(), name: Type.String(), city: Type.String() })),
});

export const RoomChoicesQuery = Type.Object(
  { hotelId: Uuid, checkIn: IsoDate, checkOut: IsoDate, guests: Guests },
  { additionalProperties: false }
);
export type RoomChoicesQuery = Static<typeof RoomChoicesQuery>;

export const RoomChoices = Type.Object({ items: Type.Array(RoomOffer) });
