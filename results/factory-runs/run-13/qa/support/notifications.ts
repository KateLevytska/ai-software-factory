import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { AccountRole, AccountStatus, type Made, type TestUser } from './accounts.ts';
import {
  BOOKING_TIME_ZONE,
  buildBookingBody,
  buildHotelStay,
  createBookableRoom,
  createBooking,
  type BookingView,
} from './bookings.ts';
import { DeskAnswer, expectDeskAnswered, sendDeskAnswer } from './desk-answers.ts';
import { createCustomerStay, type FrontDesk } from './desk.ts';
import { StoredStatus } from './free-rooms.ts';
import { buildLetterToken, type Caller } from './hotels.ts';
import { buildBearer, hasStatus, HttpStatus } from './http.ts';
import { createSignedInUser, type SignedInCustomer } from './profile.ts';
import { listCodeEmails, type SentEmail } from './registration.ts';

/** A notification as its recipient reads it (contract `Notification`). */
export interface NotificationView {
  id: string;
  type: string;
  bookingId: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  reason: string | null;
  createdAt: string;
  read: boolean;
}

/** A page of the user's notifications (contract `NotificationPage`). */
export interface NotificationPage {
  items: NotificationView[];
  total: number;
  page: number;
  size: number;
  unreadCount: number;
}

/** What the bell polls (contract `UnreadNotifications`). */
export interface UnreadNotifications {
  count: number;
  latestId: string | null;
}

/** A receptionist of a hotel: the front desk of that hotel with the account's e-mail. */
export type NotifiedDesk = FrontDesk & { email: string; id: string };

/** The kind of the e-mails notifications send (contract `EmailKind`). */
const NOTIFICATION_KIND = 'NOTIFICATION';

/** The e-mails of a notification carry the booking they are about (contract `TestEmail`). */
type NotificationMail = SentEmail & { bookingId?: string };

const POLL_TIMEOUT_MS = 30_000;
const POLL_FAST_MS = 250;
const POLL_MEDIUM_MS = 500;
const POLL_SLOW_MS = 1000;
const POLL_INTERVALS_MS = [POLL_FAST_MS, POLL_MEDIUM_MS, POLL_SLOW_MS];

/** A signed-in user's own side of the notification operations. */
export interface Recipient {
  token: string;
  email: string;
}

/** GET /notifications with a query, answered as it is; no token sends no session. */
export async function sendNotificationList(
  api: APIRequestContext,
  token: string | undefined,
  query: Record<string, string | number> = {}
): Promise<APIResponse> {
  return api.get('notifications', {
    headers: token ? buildBearer(token) : {},
    params: query,
  });
}

/** GET /notifications/unread, answered as it is; no token sends no session. */
export async function sendUnread(
  api: APIRequestContext,
  token: string | undefined
): Promise<APIResponse> {
  return api.get('notifications/unread', { headers: token ? buildBearer(token) : {} });
}

/** POST /notifications/{id}/read, answered as it is; no token sends no session. */
export async function sendNotificationRead(
  api: APIRequestContext,
  call: { token: string | undefined; notificationId: string }
): Promise<APIResponse> {
  return api.post(`notifications/${call.notificationId}/read`, {
    headers: call.token ? buildBearer(call.token) : {},
  });
}

/** POST /notifications/read-all, answered as it is; no token sends no session. */
export async function sendReadAll(
  api: APIRequestContext,
  token: string | undefined
): Promise<APIResponse> {
  return api.post('notifications/read-all', { headers: token ? buildBearer(token) : {} });
}

/** The user's notifications (first page, `size` when given), asserted 200 with the body shown when it is not. */
export async function readNotifications(
  api: APIRequestContext,
  token: string,
  query: Record<string, string | number> = {}
): Promise<NotificationPage> {
  const response = await sendNotificationList(api, token, query);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as NotificationPage;
}

/** The bell's poll, asserted 200 with the body shown when it is not. */
export async function readUnread(
  api: APIRequestContext,
  token: string
): Promise<UnreadNotifications> {
  const response = await sendUnread(api, token);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  return (await response.json()) as UnreadNotifications;
}

/** The newest notifications of a user about one booking (up to the maximum page, newest first). */
export async function listNotificationsOfBooking(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<NotificationView[]> {
  const page = await readNotifications(api, token, { size: MAX_NOTIFICATION_SIZE });
  return page.items.filter(item => item.bookingId === bookingId);
}

/** The largest page the contract allows. */
export const MAX_NOTIFICATION_SIZE = 50;

/** The notification e-mails the stub mailer wrote to an address about a booking (newest first); each carries its booking. */
async function listMailsOfBooking(
  api: APIRequestContext,
  email: string,
  bookingId: string
): Promise<NotificationMail[]> {
  const mails = (await listCodeEmails(api, email, NOTIFICATION_KIND)) as NotificationMail[];
  return mails.filter(mail => mail.bookingId === bookingId);
}

/** Waits for the worker: the notification of the type about the booking is in the user's list (it takes a few seconds). */
export async function waitForNotification(
  api: APIRequestContext,
  who: Recipient,
  about: { bookingId: string; type: string }
): Promise<NotificationView> {
  let found: NotificationView | undefined;
  await expect
    .poll(
      async () => {
        found = (await listNotificationsOfBooking(api, who.token, about.bookingId)).find(
          item => item.type === about.type
        );
        return found !== undefined;
      },
      { timeout: POLL_TIMEOUT_MS, intervals: POLL_INTERVALS_MS }
    )
    .toBe(true);
  return found!;
}

/** Waits until the stub mailer holds this many e-mails to an address about the booking. */
export async function waitForMails(
  api: APIRequestContext,
  who: Recipient,
  about: { bookingId: string; count: number }
): Promise<NotificationMail[]> {
  await expect
    .poll(async () => (await listMailsOfBooking(api, who.email, about.bookingId)).length, {
      timeout: POLL_TIMEOUT_MS,
      intervals: POLL_INTERVALS_MS,
    })
    .toBe(about.count);
  return listMailsOfBooking(api, who.email, about.bookingId);
}

/**
 * What one event gives a recipient: after the worker ran, exactly one notification of the type about the booking and
 * `mails` e-mails about the booking in all (one per event so far). Returns the notification.
 */
export async function expectOneDelivery(
  api: APIRequestContext,
  who: Recipient,
  about: { bookingId: string; type: string; mails: number }
): Promise<NotificationView> {
  const notification = await waitForNotification(api, who, about);
  await waitForMails(api, who, { bookingId: about.bookingId, count: about.mails });
  const ofType = (await listNotificationsOfBooking(api, who.token, about.bookingId)).filter(
    item => item.type === about.type
  );
  expect(ofType).toHaveLength(1);
  return notification;
}

/** What an event that is not for a user leaves them: no notification and no e-mail about the booking (read after the recipients got theirs). */
export async function expectNoDelivery(
  api: APIRequestContext,
  who: Recipient,
  bookingId: string
): Promise<void> {
  expect(await listNotificationsOfBooking(api, who.token, bookingId)).toEqual([]);
  expect(await listMailsOfBooking(api, who.email, bookingId)).toEqual([]);
}

/** POST /test/delivery-failures, answered as it is. */
export async function sendDeliveryFailures(
  api: APIRequestContext,
  data: unknown
): Promise<APIResponse> {
  return api.post('test/delivery-failures', { data });
}

/** Makes the next `times` deliveries to the address fail and checks it was set (204). */
export async function failDeliveries(
  api: APIRequestContext,
  failure: { email: string; times: number }
): Promise<void> {
  const response = await sendDeliveryFailures(api, failure);
  if (!hasStatus(response, HttpStatus.NoContent))
    throw new Error(
      `POST /test/delivery-failures answered ${response.status()}: ${await response.text()}`
    );
}

/** A hotel with one room and `count` receptionists who serve it, each signed in with their e-mail known. */
export async function createDesksOfOneHotel(
  admin: Caller,
  made: Made,
  count: number
): Promise<NotifiedDesk[]> {
  const people: {
    id: string;
    email: string;
    token: string;
    lastName: string;
    user: TestUser;
  }[] = [];
  for (let index = 0; index < count; index++) {
    const lastName = buildLetterToken();
    const { user, token } = await createSignedInUser(admin.api, made, {
      role: AccountRole.Receptionist,
      status: AccountStatus.Active,
      firstName: DESK_FIRST_NAME,
      lastName,
    });
    people.push({ id: user.id, email: user.email, token, lastName, user });
  }
  const bookable = await createBookableRoom(admin, made, {
    hotel: { timeZone: BOOKING_TIME_ZONE, receptionistIds: people.map(person => person.id) },
  });
  return people.map(person => ({
    token: person.token,
    user: person.user,
    email: person.email,
    id: person.id,
    firstName: DESK_FIRST_NAME,
    lastName: person.lastName,
    ...bookable,
  }));
}

const DESK_FIRST_NAME = 'Qa';

/** The notification side of a signed-in customer. */
export function readRecipient(customer: SignedInCustomer): Recipient {
  return { token: customer.accessToken, email: customer.user.email };
}

/** Days ahead the first stay of a notification test starts, and the stay a change moves it to: far from the change window. */
export const NOTIFIED_FROM_TODAY = 20;
export const NOTIFIED_MOVED_TO_TODAY = 40;
export const NOTIFIED_NIGHTS = 2;

/** Books a room of the desk's hotel as the customer does and checks it was accepted (201): the setup of a test about what follows. */
export async function bookAtHotelOf(
  api: APIRequestContext,
  who: { customer: SignedInCustomer; desk: FrontDesk; fromToday?: number }
): Promise<BookingView> {
  const stay = buildHotelStay(
    who.desk.hotel,
    who.fromToday ?? NOTIFIED_FROM_TODAY,
    NOTIFIED_NIGHTS
  );
  return createBooking(api, who.customer.accessToken, buildBookingBody(who.desk.room.id, stay));
}

/**
 * Everything a recipient was told about a booking, once the worker ran: exactly these types of notification, in any order,
 * and one e-mail for each. A refused request that stored an event would show here as one more.
 */
export async function expectAnnounced(
  api: APIRequestContext,
  who: Recipient,
  about: { bookingId: string; types: string[] }
): Promise<void> {
  await expect
    .poll(async () => (await listNotificationsOfBooking(api, who.token, about.bookingId)).length, {
      timeout: POLL_TIMEOUT_MS,
      intervals: POLL_INTERVALS_MS,
    })
    .toBe(about.types.length);
  await waitForMails(api, who, { bookingId: about.bookingId, count: about.types.length });
  const told = await listNotificationsOfBooking(api, who.token, about.bookingId);
  expect(told.map(item => item.type).sort()).toEqual([...about.types].sort());
}

/** The booking ids a recipient was told of, with every e-mail the stub mailer holds for them: what a refused request must not add to. */
export async function expectOnlyBookingsAnnounced(
  api: APIRequestContext,
  who: Recipient,
  bookingIds: string[]
): Promise<void> {
  await expect
    .poll(async () => (await readNotifications(api, who.token)).total, {
      timeout: POLL_TIMEOUT_MS,
      intervals: POLL_INTERVALS_MS,
    })
    .toBe(bookingIds.length);
  await expect
    .poll(async () => (await listCodeEmails(api, who.email, NOTIFICATION_KIND)).length, {
      timeout: POLL_TIMEOUT_MS,
      intervals: POLL_INTERVALS_MS,
    })
    .toBe(bookingIds.length);
  const page = await readNotifications(api, who.token);
  expect(page.items.map(item => item.bookingId).sort()).toEqual([...bookingIds].sort());
}

/** What `announceToCustomer` does: whose desk confirms bookings of which customer, on which days (counted from the hotel's today), and whether it waits for each notification. */
export interface Announcement {
  desk: FrontDesk;
  customer: SignedInCustomer;
  days: number[];
  settle: boolean;
}

/**
 * Stores a one-night REQUESTED booking of the customer for each day and confirms it as the desk does: the customer gets one
 * BOOKING_CONFIRMED notification per day. Returns the booking ids in the order of the days; with `settle` each notification is
 * waited for before the next booking is confirmed, so their times follow the order.
 */
export async function announceToCustomer(
  api: APIRequestContext,
  announcement: Announcement
): Promise<string[]> {
  const ids: string[] = [];
  for (const day of announcement.days) {
    const bookingId = await createCustomerStay(api, announcement.desk, {
      customerId: announcement.customer.user.id,
      status: StoredStatus.Requested,
      fromToday: day,
      nights: ANNOUNCED_NIGHTS,
    });
    await expectDeskAnswered(
      await sendDeskAnswer(api, {
        token: announcement.desk.token,
        bookingId,
        answer: DeskAnswer.Confirm,
      })
    );
    if (announcement.settle)
      await waitForNotification(api, readRecipient(announcement.customer), {
        bookingId,
        type: 'BOOKING_CONFIRMED',
      });
    ids.push(bookingId);
  }
  return ids;
}

/** The page a response (200) carries in its body. */
export async function readPageBody(response: APIResponse): Promise<NotificationPage> {
  return (await response.json()) as NotificationPage;
}

/** The bell's answer a response (200) carries in its body. */
export async function readUnreadBody(response: APIResponse): Promise<UnreadNotifications> {
  return (await response.json()) as UnreadNotifications;
}

/** A booking a test makes a later stay for, so that it does not overlap the first (days from the hotel's today). */
export const NOTIFIED_LATER_FROM_TODAY = 30;

/** The length of the stays `announceToCustomer` stores. */
export const ANNOUNCED_NIGHTS = 1;
