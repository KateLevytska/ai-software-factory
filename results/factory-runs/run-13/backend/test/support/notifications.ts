// What the tests of the notifications share (UC-13, UC-14, UC-18): the four reads and writes of a user's
// notifications, the failure a test asks for, and a scene of a hotel with its receptionist and a customer.
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { EmailKind } from '../../src/core/db-schema.ts';
import { handleDueEvents } from '../../src/core/outbox.ts';
import type { Notification } from '../../src/features/notifications/schemas.ts';
import { createReceptionist } from './desk.ts';
import { insertHotel, insertRoom, openTestDb } from './db.ts';
import { buildBookingBody, buildStayAfter, bookRoomAs, createCustomer, PHONE } from './bookings.ts';
import { listSentEmails, TODAY } from './app.ts';

type Headers = { authorization: string };

export const getNotifications = (
  app: FastifyInstance,
  headers: Headers | undefined,
  query: Record<string, string> = {}
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: '/notifications', ...(headers ? { headers } : {}), query });

export const getUnread = (
  app: FastifyInstance,
  headers: Headers | undefined
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'GET', url: '/notifications/unread', ...(headers ? { headers } : {}) });

export const postRead = (
  app: FastifyInstance,
  headers: Headers | undefined,
  notificationId: string
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/notifications/${notificationId}/read`,
    ...(headers ? { headers } : {}),
  });

export const postReadAll = (
  app: FastifyInstance,
  headers: Headers | undefined
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/notifications/read-all', ...(headers ? { headers } : {}) });

export const postDeliveryFailure = (
  app: FastifyInstance,
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({ method: 'POST', url: '/test/delivery-failures', payload: body });

/** The notifications of a user, newest first. */
export async function readNotifications(
  app: FastifyInstance,
  headers: Headers
): Promise<Notification[]> {
  const response = await getNotifications(app, headers);
  return response.json<{ items: Notification[] }>().items;
}

/** The e-mails about bookings an address got (not its codes). */
export async function listNotificationMails(app: FastifyInstance, to: string) {
  return (await listSentEmails(app, to)).filter(
    mail => mail.kind === String(EmailKind.Notification)
  );
}

/** A hotel with a receptionist, a customer and the customer's booking made through the API. */
export async function seedNotificationScene(app: FastifyInstance) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const receptionist = await createReceptionist(app, [hotel.id]);
  const customer = await createCustomer(app, { phone: PHONE });
  const stay = buildStayAfter(TODAY, 5, 8);
  const booking = await bookRoomAs(app, customer.headers, buildBookingBody(room, stay));
  return { hotel, room, receptionist, customer, stay, booking };
}

/** One round of the worker; the causes of the failures it meets go to `failures` (a test of a failure reads them). */
export const runWorker = (app: FastifyInstance, failures: unknown[] = []): Promise<number> =>
  handleDueEvents(app.deps, error => failures.push(error));
