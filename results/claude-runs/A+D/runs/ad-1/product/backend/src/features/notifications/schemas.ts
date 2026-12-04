// A user's notifications about bookings (BKG-NTF-001).
import { Type, type Static } from '@sinclair/typebox';
import { BookingEventType } from '../../core/booking.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { createPageSchema, createPagingQuery, OptionalText } from '../../core/validation.ts';

export const Notification = Type.Object({
  id: Type.String(),
  type: Type.Enum(BookingEventType),
  bookingId: Type.String(),
  hotelName: Type.String(),
  checkIn: Type.String(),
  checkOut: Type.String(),
  /** The reason of a rejection; null for every other type. */
  reason: OptionalText,
  createdAt: Type.String({ format: 'date-time' }),
  read: Type.Boolean(),
});
export type Notification = Static<typeof Notification>;

export const NotificationPage = createPageSchema(Notification);
export type NotificationPage = Static<typeof NotificationPage>;

export const NotificationsQuery = Type.Object(
  {
    ...createPagingQuery(PRODUCT_CONFIG.domain.pages.notifications),
  },
  { additionalProperties: false }
);
export type NotificationsQuery = Static<typeof NotificationsQuery>;

export const UnreadCount = Type.Object({ count: Type.Integer({ minimum: 0 }) });
