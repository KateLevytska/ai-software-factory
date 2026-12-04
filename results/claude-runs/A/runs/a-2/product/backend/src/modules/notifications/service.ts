import type { AppDeps } from '../../app.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';

export interface NotificationMessage {
  kind: string;
  bookingId: number | null;
  title: string;
  body: string;
}

/** Sends a message to accounts: in the app (the bell) and by e-mail. */
export async function notifyUsers(deps: Pick<AppDeps, 'db' | 'mailer'>, userIds: number[], message: NotificationMessage) {
  if (!userIds.length) return;
  const users = await deps.db
    .insertInto('notifications')
    .values(
      userIds.map((userId) => ({
        user_id: userId,
        kind: message.kind,
        booking_id: message.bookingId,
        title: message.title,
        body: message.body,
      })),
    )
    .returning('user_id')
    .execute();
  const recipients = await deps.db
    .selectFrom('users')
    .select('email')
    .where(
      'id',
      'in',
      users.map((row) => row.user_id),
    )
    .execute();
  await Promise.all(recipients.map(({ email }) => sendLetter(deps, email, message)));
}

export async function sendLetter(deps: Pick<AppDeps, 'mailer'>, email: string, message: NotificationMessage) {
  await deps.mailer.send({
    to: email,
    subject: `${PRODUCT_CONFIG.identity.name}: ${message.title}`,
    text: `${message.body}\n\nКоманда ${PRODUCT_CONFIG.identity.name}`,
  });
}

/** The active receptionists of a hotel. */
export async function deskOf(deps: Pick<AppDeps, 'db'>, hotelId: number): Promise<number[]> {
  const rows = await deps.db
    .selectFrom('users')
    .select('id')
    .where('role', '=', 'receptionist')
    .where('hotel_id', '=', hotelId)
    .where('status', '=', 'active')
    .execute();
  return rows.map((row) => row.id);
}
