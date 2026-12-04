import { Type, type Static } from '@sinclair/typebox';
import { BookingChange, BookingFields } from '../../core/booking-schema.ts';
import { PhoneField } from '../../core/formats.ts';
import { IdText } from '../../core/ids.ts';
import { StaySearchFields } from '../../core/offer-schema.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { ShortTextField } from '../../core/formats.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';

/** The contract's BookingTab. */
export enum BookingTab {
  Upcoming = 'upcoming',
  Past = 'past',
  Cancelled = 'cancelled',
}

export const BookingListQuery = Type.Object(
  { tab: Type.Enum(BookingTab), ...PageFields },
  { additionalProperties: false }
);
export type BookingListQuery = Static<typeof BookingListQuery>;

export const BookingParams = Type.Object({ bookingId: IdText }, { additionalProperties: false });
export type BookingParams = Static<typeof BookingParams>;

/**
 * The contract's BookingCreate: a BookingChange and the phone, DEF-ACC-10's; it is read only when the
 * account has none.
 */
export const BookingCreate = Type.Object(
  { ...BookingChange.properties, phone: Type.Optional(PhoneField) },
  { additionalProperties: false }
);
export type BookingCreate = Static<typeof BookingCreate>;

/** The contract's listHotelsForChange query: the city and the stay and party the hotels must be free for. */
export const HotelsForChangeQuery = Type.Object(
  { city: ShortTextField, ...StaySearchFields },
  { additionalProperties: false }
);
export type HotelsForChangeQuery = Static<typeof HotelsForChangeQuery>;

/** The contract's listRoomsForChange query: the hotel and the stay and party the rooms must be free for. */
export const RoomsForChangeQuery = Type.Object(
  { hotelId: IdText, ...StaySearchFields },
  { additionalProperties: false }
);
export type RoomsForChangeQuery = Static<typeof RoomsForChangeQuery>;

/** The contract's Booking: what the customer's list, details and answers to a booking show. */
export const Booking = Type.Object({
  ...BookingFields,
  hasReview: Type.Boolean(),
  canChange: Type.Boolean({ description: 'BKG-LC-002 at the time of the answer' }),
  canCancel: Type.Boolean({ description: 'BKG-LC-002 at the time of the answer' }),
  canReview: Type.Boolean({ description: 'COMPLETED without a review' }),
});
export type Booking = Static<typeof Booking>;

/** The contract's BookingPage. */
export const BookingPage = PageOf(Booking);
export type BookingPage = Static<typeof BookingPage>;

/**
 * The contract's ReviewCreate (BKG-REV-001): a rating on the product's scale and a comment of the
 * product's length, both optional (the service refuses neither). A blank comment is no comment.
 */
export const ReviewCreate = Type.Object(
  {
    rating: Type.Optional(
      Type.Integer({
        minimum: PRODUCT_CONFIG.fields.ratingMin,
        maximum: PRODUCT_CONFIG.fields.ratingMax,
      })
    ),
    comment: Type.Optional(
      Type.String({
        minLength: 1,
        maxLength: PRODUCT_CONFIG.domain.reviews.commentMaxLength,
        pattern: '\\S',
      })
    ),
  },
  { additionalProperties: false }
);
export type ReviewCreate = Static<typeof ReviewCreate>;

/** The contract's Review. */
export const Review = Type.Object({
  id: Type.String(),
  bookingId: Type.String(),
  rating: Type.Union([Type.Integer(), Type.Null()]),
  comment: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String({ format: 'date-time' }),
});
export type Review = Static<typeof Review>;
