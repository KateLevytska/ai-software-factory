// The e-mail of a notification (BKG-NTF-001): what happened to which booking, in words.
import { BookingEventType, EmailKind } from './db-schema.ts';
import type { Mail } from './mailer.ts';

/** What the e-mail needs of the notification it repeats. */
export interface NotificationMailValues {
  readonly to: string;
  readonly type: BookingEventType;
  readonly bookingId: string;
  readonly hotelName: string;
  readonly checkIn: string;
  readonly checkOut: string;
  readonly reason: string | null;
}

const SUBJECTS: Readonly<Record<BookingEventType, string>> = {
  [BookingEventType.Created]: 'A new booking',
  [BookingEventType.Changed]: 'A booking was changed',
  [BookingEventType.Cancelled]: 'A booking was cancelled',
  [BookingEventType.Confirmed]: 'Your booking is confirmed',
  [BookingEventType.CallRequested]: 'The hotel asks you to call',
  [BookingEventType.Rejected]: 'Your booking was rejected',
};

export function buildNotificationMail(values: NotificationMailValues): Mail {
  const about = `${values.hotelName}, ${values.checkIn} – ${values.checkOut}`;
  const reason = values.reason ? ` Reason: ${values.reason}` : '';
  return {
    to: values.to,
    kind: EmailKind.Notification,
    subject: SUBJECTS[values.type],
    text: `${SUBJECTS[values.type]}: ${about}.${reason}`,
    bookingId: values.bookingId,
  };
}
