// The front desk's bookings (BKG-DESK-001): the list of the staff's hotels, the decisions, the
// changes and the bookings made for a customer or a visitor.
import { Type, type Static } from '@sinclair/typebox';
import { BookingStatus, STAY_FIELDS } from '../../core/booking.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RoomOffer } from '../../core/room-offer.ts';
import {
  createPageSchema,
  createPagingQuery,
  Email,
  Guests,
  IsoDate,
  OptionalText,
  PersonName,
  Phone,
  RequiredLongText,
  Uuid,
} from '../../core/validation.ts';

/** Whom a booking is for: a customer's account or a visitor without one. */
export enum GuestKind {
  Customer = 'CUSTOMER',
  Visitor = 'VISITOR',
}

export const DeskGuest = Type.Object({
  kind: Type.Enum(GuestKind),
  firstName: OptionalText,
  lastName: OptionalText,
  phone: OptionalText,
});

export type DeskGuest = Static<typeof DeskGuest>;

export const DeskBooking = Type.Object({
  id: Type.String(),
  ...STAY_FIELDS,
  guest: DeskGuest,
  createdAt: Type.String({ format: 'date-time' }),
  canChange: Type.Boolean(),
});
export type DeskBooking = Static<typeof DeskBooking>;

export const DeskBookingPage = createPageSchema(DeskBooking);
export type DeskBookingPage = Static<typeof DeskBookingPage>;

export const DeskQuery = Type.Object(
  {
    checkIn: Type.Optional(IsoDate),
    checkOut: Type.Optional(IsoDate),
    hotelId: Type.Optional(Uuid),
    roomId: Type.Optional(Uuid),
    status: Type.Optional(Type.Array(Type.Enum(BookingStatus), { uniqueItems: true })),
    query: Type.Optional(Type.String({ maxLength: PRODUCT_CONFIG.fields.shortTextMaxLength })),
    ...createPagingQuery(PRODUCT_CONFIG.domain.pages.desk),
  },
  { additionalProperties: false }
);
export type DeskQuery = Static<typeof DeskQuery>;

export const Visitor = Type.Object({ firstName: PersonName, lastName: PersonName, phone: Phone });

export const DeskBookingInput = Type.Object({
  roomId: Uuid,
  checkIn: IsoDate,
  checkOut: IsoDate,
  guests: Guests,
  /** Exactly one of a customer's e-mail or a visitor (BKG-DESK-001). */
  customerEmail: Type.Optional(Email),
  visitor: Type.Optional(Visitor),
});
export type DeskBookingInput = Static<typeof DeskBookingInput>;

export const RejectInput = Type.Object({ reason: RequiredLongText });
export type RejectInput = Static<typeof RejectInput>;

export const DeskRoom = Type.Object({
  id: Type.String(),
  hotelId: Type.String(),
  name: Type.String(),
  category: Type.String(),
  capacity: Type.Integer(),
});

export type DeskRoom = Static<typeof DeskRoom>;

export const DeskRooms = Type.Object({ items: Type.Array(DeskRoom) });
export type DeskRooms = Static<typeof DeskRooms>;

export const DeskRoomsQuery = Type.Object(
  { hotelId: Type.Optional(Uuid) },
  { additionalProperties: false }
);
export type DeskRoomsQuery = Static<typeof DeskRoomsQuery>;

export const DeskStayQuery = Type.Object(
  { checkIn: IsoDate, checkOut: IsoDate, guests: Guests },
  { additionalProperties: false }
);
export type DeskStayQuery = Static<typeof DeskStayQuery>;

export const DeskRoomOptionsQuery = Type.Object(
  { hotelId: Uuid, checkIn: IsoDate, checkOut: IsoDate, guests: Guests },
  { additionalProperties: false }
);
export type DeskRoomOptionsQuery = Static<typeof DeskRoomOptionsQuery>;

export const DeskRoomOffers = Type.Object({ items: Type.Array(RoomOffer) });
