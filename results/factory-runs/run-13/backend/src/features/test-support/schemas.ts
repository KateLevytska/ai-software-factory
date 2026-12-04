import { Type, type Static } from '@sinclair/typebox';
import { BookingStatus } from '../../core/booking-state.ts';
import { EmailKind, StoredBookingStatus, UserStatus } from '../../core/db-schema.ts';
import { EmailField, PersonNameField, PhoneField } from '../../core/formats.ts';
import { Money } from '../../core/money.ts';
import { IdText, UUID_PATTERN } from '../../core/ids.ts';
import { MAX_MAP_LINK_LENGTH } from '../../core/map-links.ts';
import { PageFields } from '../../core/page.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { Role } from '../../core/security.ts';
import { GuestsField, StayDateField } from '../../core/stay.ts';
import { Session } from '../../core/session-schema.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../core/staff-limits.ts';

export const TestUserCreate = Type.Object(
  {
    role: Type.Enum(Role),
    email: Type.Optional(EmailField),
    firstName: Type.Optional(PersonNameField),
    lastName: Type.Optional(PersonNameField),
    phone: Type.Optional(PhoneField),
    hotelIds: Type.Optional(
      Type.Array(Type.String({ pattern: UUID_PATTERN }), {
        uniqueItems: true,
        maxItems: MAX_HOTELS_PER_RECEPTIONIST,
      })
    ),
    emailConfirmed: Type.Optional(Type.Boolean()),
    status: Type.Optional(Type.Enum(UserStatus)),
  },
  { additionalProperties: false }
);
export type TestUserCreate = Static<typeof TestUserCreate>;

export const TestUser = Type.Object({
  id: Type.String(),
  email: Type.String(),
  password: Type.String(),
  session: Type.Optional(Session),
});
export type TestUser = Static<typeof TestUser>;

/** The product's now a test sets (`PUT /test/clock`): an instant with its offset, answered in UTC. */
export const TestClock = Type.Object(
  { now: Type.String({ format: 'date-time' }) },
  { additionalProperties: false }
);
export type TestClock = Static<typeof TestClock>;

/** A test names a few records; a list this long is a mistake, and it is bound as one array. */
export const MAX_IDS_PER_KIND = 200;

const IdList = Type.Array(Type.String({ pattern: UUID_PATTERN }), { maxItems: MAX_IDS_PER_KIND });

/** A link as a test says it: not blank, as long as a map link may be. */
const MapLinkText = Type.String({ minLength: 1, pattern: '\\S', maxLength: MAX_MAP_LINK_LENGTH });

/** `POST /test/map-links`: where a short Google Maps link leads, so a test needs no network (DEF-FORM-02). */
export const TestMapLink = Type.Object(
  { link: MapLinkText, target: MapLinkText },
  { additionalProperties: false }
);
export type TestMapLink = Static<typeof TestMapLink>;

/** `POST /test/delivery-failures`: the next deliveries to an address fail, so a test sees the retry. */
export const TestDeliveryFailure = Type.Object(
  {
    email: EmailField,
    times: Type.Integer({ minimum: 0, maximum: 5, description: 'At most five failures at once' }),
  },
  { additionalProperties: false }
);
export type TestDeliveryFailure = Static<typeof TestDeliveryFailure>;

/** The records a test made, named by id: `POST /test/cleanup` removes them with what depends on them. */
export const TestCleanup = Type.Object(
  {
    userIds: Type.Optional(IdList),
    hotelIds: Type.Optional(IdList),
    roomIds: Type.Optional(IdList),
    bookingIds: Type.Optional(IdList),
    photoIds: Type.Optional(IdList),
    mapLinks: Type.Optional(Type.Array(MapLinkText, { maxItems: MAX_IDS_PER_KIND })),
  },
  { additionalProperties: false }
);
export type TestCleanup = Static<typeof TestCleanup>;

/** How many records of each kind a removal took, those that depended on a named one included. */
export const TestRemoved = Type.Object({
  users: Type.Integer(),
  hotels: Type.Integer(),
  rooms: Type.Integer(),
  bookings: Type.Integer(),
  photos: Type.Integer(),
  mapLinks: Type.Integer(),
});
export type TestRemoved = Static<typeof TestRemoved>;

/** `GET /test/emails`: the address the e-mails went to (any letter case) and a page of them. */
export const TestEmailsQuery = Type.Object(
  {
    to: Type.String({
      minLength: 1,
      pattern: '\\S',
      maxLength: PRODUCT_CONFIG.fields.longTextMaxLength,
    }),
    ...PageFields,
  },
  { additionalProperties: false }
);
export type TestEmailsQuery = Static<typeof TestEmailsQuery>;

const TestEmail = Type.Object({
  id: Type.String(),
  to: Type.String(),
  kind: Type.Enum(EmailKind),
  subject: Type.String(),
  text: Type.String(),
  code: Type.Optional(Type.String()),
  bookingId: Type.Optional(Type.String()),
  createdAt: Type.String({ format: 'date-time' }),
});

export const TestEmailPage = Type.Object({
  items: Type.Array(TestEmail),
  total: Type.Integer(),
  page: Type.Integer(),
  size: Type.Integer(),
});
export type TestEmailPage = Static<typeof TestEmailPage>;

/** A visitor: someone who has no account, booked by the front desk (BKG-DESK-001). */
export const Visitor = Type.Object(
  { firstName: PersonNameField, lastName: PersonNameField, phone: PhoneField },
  { additionalProperties: false }
);

/** `POST /test/bookings`: a booking of any dates and stored state; exactly one of `customerId` and `visitor`. */
export const TestBookingCreate = Type.Object(
  {
    roomId: IdText,
    checkIn: StayDateField,
    checkOut: StayDateField,
    guests: GuestsField,
    status: Type.Enum(StoredBookingStatus),
    rejectionReason: Type.Optional(
      Type.String({
        minLength: 1,
        pattern: '\\S',
        maxLength: PRODUCT_CONFIG.fields.longTextMaxLength,
      })
    ),
    customerId: Type.Optional(IdText),
    visitor: Type.Optional(Visitor),
    // Not of the year 0000, which PostgreSQL does not have (a value it refuses is a 500, BE-ERR-02).
    createdAt: Type.Optional(Type.String({ format: 'date-time', pattern: '^(?!0000)' })),
  },
  { additionalProperties: false }
);
export type Visitor = Static<typeof Visitor>;
export type TestBookingCreate = Static<typeof TestBookingCreate>;

/** The booking a test made: its state as the product shows it (IN_PROGRESS and COMPLETED are derived) and its price. */
export const TestBooking = Type.Object({
  id: Type.String(),
  status: BookingStatus,
  price: Money,
});
export type TestBooking = Static<typeof TestBooking>;
