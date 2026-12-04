import { Type, type Static } from '@sinclair/typebox';
import { BookingChange, BookingFields } from '../../core/booking-schema.ts';
import { BookingStatus } from '../../core/booking-state.ts';
import { EmailField, PersonNameField, PhoneField, ShortTextField } from '../../core/formats.ts';
import { IdText } from '../../core/ids.ts';
import { StaySearchFields } from '../../core/offer-schema.ts';
import { PageFields, PageOf } from '../../core/page.ts';
import { RoomCategory } from '../../core/room-category.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { StayDateField } from '../../core/stay.ts';

/** The contract's `size` of the desk list: at most 50. */
const LIST_SIZE_LIMIT = 50;
/** The seven states of the contract, each named once. */
const MAX_STATUS_FILTERS = 7;

/** The contract's DeskAction: what the desk offers on a booking now. */
export enum DeskAction {
  Confirm = 'CONFIRM',
  RequestCall = 'REQUEST_CALL',
  Reject = 'REJECT',
  Change = 'CHANGE',
  Cancel = 'CANCEL',
}

/** The contract's GuestKind. */
export enum GuestKind {
  Customer = 'CUSTOMER',
  Visitor = 'VISITOR',
}

export const DeskBookingParams = Type.Object(
  { bookingId: IdText },
  { additionalProperties: false }
);
export type DeskBookingParams = Static<typeof DeskBookingParams>;

/** The contract's listDeskBookings query; `from` and `to` come together, which the service checks. */
export const DeskBookingQuery = Type.Object(
  {
    from: Type.Optional(StayDateField),
    to: Type.Optional(StayDateField),
    hotelId: Type.Optional(IdText),
    roomId: Type.Optional(IdText),
    status: Type.Optional(
      Type.Array(BookingStatus, { maxItems: MAX_STATUS_FILTERS, uniqueItems: true })
    ),
    guest: Type.Optional(
      Type.String({
        minLength: 1,
        maxLength: ShortTextField.maxLength,
        pattern: '\\S',
        description: 'Part of the first and last name or of the phone',
      })
    ),
    ...PageFields,
    // No default of its own: a list without `size` is `domain.pages.desk` long (the contract).
    size: Type.Optional(Type.Integer({ minimum: 1, maximum: LIST_SIZE_LIMIT })),
  },
  { additionalProperties: false }
);
export type DeskBookingQuery = Static<typeof DeskBookingQuery>;

/** The contract's listDeskRoomsForChange query: the stay and party the rooms of the booking's hotel must be free for. */
export const DeskRoomsQuery = Type.Object(StaySearchFields, { additionalProperties: false });
export type DeskRoomsQuery = Static<typeof DeskRoomsQuery>;

const DeskRoom = Type.Object({
  id: Type.String(),
  name: Type.String(),
  category: Type.Enum(RoomCategory),
  capacity: Type.Integer(),
});

const DeskHotel = Type.Object({
  id: Type.String(),
  name: Type.String(),
  timeZone: Type.String(),
  rooms: Type.Array(DeskRoom),
});

/** The contract's DeskHotelList. */
export const DeskHotelList = Type.Object({ items: Type.Array(DeskHotel) });
export type DeskHotelList = Static<typeof DeskHotelList>;

/** The contract's Visitor: a guest without an account, by name (DEF-ACC-06) and phone (DEF-ACC-10). */
const Visitor = Type.Object(
  { firstName: PersonNameField, lastName: PersonNameField, phone: PhoneField },
  { additionalProperties: false }
);

/** The contract's DeskBookingCreate: a BookingChange and exactly one of `email` and `visitor`, which the service checks. */
export const DeskBookingCreate = Type.Object(
  {
    ...BookingChange.properties,
    email: Type.Optional(EmailField),
    visitor: Type.Optional(Visitor),
  },
  { additionalProperties: false }
);
export type DeskBookingCreate = Static<typeof DeskBookingCreate>;

/** The contract's BookingGuest: a customer's account or a visitor; the phone when there is one. */
const BookingGuest = Type.Object({
  kind: Type.Enum(GuestKind),
  firstName: Type.String(),
  lastName: Type.String(),
  phone: Type.Union([Type.String(), Type.Null()]),
});

/** The contract's DeskBooking. */
export const DeskBooking = Type.Object({
  ...BookingFields,
  guest: BookingGuest,
  actions: Type.Array(Type.Enum(DeskAction), {
    description: 'What the desk offers at the time of the answer',
  }),
});
export type DeskBooking = Static<typeof DeskBooking>;

/** The contract's DeskBookingPage. */
export const DeskBookingPage = PageOf(DeskBooking);
export type DeskBookingPage = Static<typeof DeskBookingPage>;

/** The contract's Rejection: the reason the customer sees, not blank, at most `fields.longTextMaxLength` characters. */
export const Rejection = Type.Object(
  {
    reason: Type.String({
      minLength: 1,
      maxLength: PRODUCT_CONFIG.fields.longTextMaxLength,
      pattern: '\\S',
      description: `At most ${PRODUCT_CONFIG.fields.longTextMaxLength} characters`,
    }),
  },
  { additionalProperties: false }
);
export type Rejection = Static<typeof Rejection>;
