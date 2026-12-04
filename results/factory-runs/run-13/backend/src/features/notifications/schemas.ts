import { Type, type Static } from '@sinclair/typebox';
import { BookingEventType } from '../../core/db-schema.ts';
import { IdText } from '../../core/ids.ts';
import { PageFields } from '../../core/page.ts';

/** The contract's `size` of the notifications: at most 50. */
const LIST_SIZE_LIMIT = 50;

/** The contract's listNotifications query: `size` is `domain.pages.notifications` unless given. */
export const NotificationQuery = Type.Object(
  {
    page: PageFields.page,
    size: Type.Optional(Type.Integer({ minimum: 1, maximum: LIST_SIZE_LIMIT })),
  },
  { additionalProperties: false }
);
export type NotificationQuery = Static<typeof NotificationQuery>;

export const NotificationParams = Type.Object(
  { notificationId: IdText },
  { additionalProperties: false }
);
export type NotificationParams = Static<typeof NotificationParams>;

export const Notification = Type.Object({
  id: Type.String(),
  type: Type.Enum(BookingEventType),
  bookingId: Type.String(),
  hotelName: Type.String(),
  checkIn: Type.String({ format: 'date' }),
  checkOut: Type.String({ format: 'date' }),
  reason: Type.Union([Type.String(), Type.Null()]),
  createdAt: Type.String({ format: 'date-time' }),
  read: Type.Boolean(),
});
export type Notification = Static<typeof Notification>;

export const NotificationPage = Type.Object({
  items: Type.Array(Notification),
  total: Type.Integer(),
  page: Type.Integer(),
  size: Type.Integer(),
  unreadCount: Type.Integer(),
});
export type NotificationPage = Static<typeof NotificationPage>;

export const UnreadNotifications = Type.Object({
  count: Type.Integer(),
  latestId: Type.Union([Type.String(), Type.Null()]),
});
export type UnreadNotifications = Static<typeof UnreadNotifications>;
