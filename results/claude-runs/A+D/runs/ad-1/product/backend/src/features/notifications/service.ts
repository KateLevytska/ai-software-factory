// Notifications (BKG-NTF-001): the outbox's consumer turns each booking event into one notification
// per recipient — the hotel's receptionists for what the owner did, the owner for what staff did,
// never the actor — and an e-mail sent after the commit; each user reads and marks only their own.
import type { Transaction } from 'kysely';
import { BookingEventType } from '../../core/booking.ts';
import type { Database } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { NotFound } from '../../core/errors.ts';
import type { BookingEvent, OutboxConsumer } from '../../core/outbox.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import type { Principal } from '../../core/security.ts';
import {
  countUnread,
  findEventBooking,
  insertNotifications,
  listHotelReceptionists,
  listNotifications,
  listUnsentEmails,
  markAllRead,
  markEmailed,
  markRead,
  type UnsentEmailRow,
} from './repository.ts';
import type { Notification, NotificationPage, NotificationsQuery } from './schemas.ts';

/** E-mails sent in one round. */
const EMAIL_BATCH = 100;

/** The subject of each e-mail, in the product's language. */
const EMAIL_SUBJECTS: Readonly<Record<BookingEventType, string>> = {
  [BookingEventType.Created]: 'Нове бронювання',
  [BookingEventType.Changed]: 'Бронювання змінено',
  [BookingEventType.Cancelled]: 'Бронювання скасовано',
  [BookingEventType.Confirmed]: 'Бронювання підтверджено',
  [BookingEventType.CallRequested]: 'Готель просить зателефонувати',
  [BookingEventType.Rejected]: 'Бронювання відхилено',
};

const NO_NOTIFICATION = 'There is no such notification.';

/** Who learns of the event: the owner of what staff did, the hotel's staff of what the owner did. */
async function findRecipients(trx: Transaction<Database>, event: BookingEvent): Promise<string[]> {
  const booking = await findEventBooking(trx, event.bookingId);
  if (!booking) return [];
  const recipients =
    booking.owner_id === event.actorId
      ? await listHotelReceptionists(trx, booking.hotel_id)
      : [booking.owner_id ?? ''];
  return recipients.filter(id => id && id !== event.actorId);
}

function buildEmail(row: UnsentEmailRow): { subject: string; text: string } {
  const type = row.type;
  const reason = row.reason ? ` Причина: ${row.reason}.` : '';
  return {
    subject: `${PRODUCT_CONFIG.identity.name}: ${EMAIL_SUBJECTS[type]}`,
    text: `${EMAIL_SUBJECTS[type]}: ${row.hotel_name}, ${row.check_in} — ${row.check_out}.${reason}`,
  };
}

/** Sends every e-mail not sent yet; one that fails waits for the next round. */
async function sendPendingEmails(deps: Deps): Promise<void> {
  const failures: unknown[] = [];
  for (const row of await listUnsentEmails(deps.db, EMAIL_BATCH)) {
    try {
      await deps.mailer.send({ to: row.email, ...buildEmail(row), sentAt: deps.clock.getNow() });
      await markEmailed(deps.db, row.id, deps.clock.getNow());
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length) throw new AggregateError(failures, 'some notification e-mails failed');
}

/** The outbox's consumer of booking events (BKG-EVT-001 → BKG-NTF-001). */
export function createNotificationConsumer(deps: Deps): OutboxConsumer {
  return {
    consume: async (trx, event) => {
      const recipients = await findRecipients(trx, event);
      await insertNotifications(
        trx,
        recipients.map(userId => ({
          event_id: event.id,
          user_id: userId,
          booking_id: event.bookingId,
          type: event.type,
          reason: event.reason,
          created_at: event.createdAt,
        }))
      );
    },
    deliver: async () => sendPendingEmails(deps),
  };
}

export async function listMyNotifications(
  deps: Deps,
  principal: Principal,
  query: NotificationsQuery
): Promise<NotificationPage> {
  const { rows, total } = await listNotifications(deps.db, { userId: principal.id, ...query });
  return {
    items: rows.map((row): Notification => ({
      id: row.id,
      type: row.type,
      bookingId: row.booking_id,
      hotelName: row.hotel_name,
      checkIn: row.check_in,
      checkOut: row.check_out,
      reason: row.reason,
      createdAt: row.created_at.toISOString(),
      read: row.read_at !== null,
    })),
    total,
    page: query.page,
    size: query.size,
  };
}

export async function countMyUnread(deps: Deps, principal: Principal): Promise<number> {
  return countUnread(deps.db, principal.id);
}

export async function readNotification(
  deps: Deps,
  principal: Principal,
  id: string
): Promise<void> {
  const own = await markRead(deps.db, { id, userId: principal.id, now: deps.clock.getNow() });
  if (!own) throw new NotFound(NO_NOTIFICATION, RuleId.BkgAuth001);
}

export async function readAllNotifications(deps: Deps, principal: Principal): Promise<void> {
  await markAllRead(deps.db, principal.id, deps.clock.getNow());
}
