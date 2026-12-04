import type { APIRequestContext } from '@playwright/test';
import { buildHotelStay } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import {
  ANNOUNCED_NIGHTS,
  announceToCustomer,
  bookAtHotelOf,
  MAX_NOTIFICATION_SIZE,
  NOTIFIED_LATER_FROM_TODAY,
  readPageBody,
  readNotifications,
  readUnread,
  readUnreadBody,
  sendUnread,
  sendNotificationList,
  sendNotificationRead,
  sendReadAll,
  type NotificationView,
  type NotifiedDesk,
} from '../support/notifications.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import type { SignedInCustomer } from '../support/profile.ts';

const DAYS_OF_THREE = [10, 12, 14];
const FIRST_DAY_OF_MANY = 10;

/** Confirms one more booking of the customer than a page holds and waits until every notification is there; returns the booking ids, the oldest first. */
async function announceMoreThanAPage(
  api: APIRequestContext,
  desk: NotifiedDesk,
  customer: SignedInCustomer
): Promise<string[]> {
  const count = PRODUCT_CONFIG.domain.pages.notifications + 1;
  const days = Array.from({ length: count }, (_, index) => FIRST_DAY_OF_MANY + index);
  const ids = await announceToCustomer(api, { desk, customer, days, settle: false });
  await expect
    .poll(async () => (await readNotifications(api, customer.accessToken)).total)
    .toBe(count);
  return ids;
}

function readTimes(items: NotificationView[]): number[] {
  return items.map(item => Date.parse(item.createdAt));
}

test('B-22 AC-5: GET /notifications returns the own ones newest first with type, hotel, dates, time and read @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  const ids = await announceToCustomer(api, {
    desk,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });

  const response = await sendNotificationList(api, customer.accessToken);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const page = await readPageBody(response);

  expect(page).toMatchObject({ total: 3, page: 0, unreadCount: 3 });
  expect(page.items.map(item => item.bookingId)).toEqual([...ids].reverse());
  for (const [index, item] of page.items.entries()) {
    const stay = buildHotelStay(desk.hotel, [...DAYS_OF_THREE].reverse()[index]!, ANNOUNCED_NIGHTS);
    expect(item).toMatchObject({
      type: 'BOOKING_CONFIRMED',
      hotelName: desk.hotel.name,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      reason: null,
      read: false,
    });
  }
  const times = readTimes(page.items);
  expect(times.every(time => !Number.isNaN(time))).toBe(true);
  expect(times).toEqual([...times].sort((first, second) => second - first));
});

test('B-22 AC-5: the first page holds domain.pages.notifications notifications by default @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const ids = await announceMoreThanAPage(api, hotelDesks[0]!, customer);

  const response = await sendNotificationList(api, customer.accessToken);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const page = await readPageBody(response);

  expect(page.size).toBe(PRODUCT_CONFIG.domain.pages.notifications);
  expect(page.items).toHaveLength(PRODUCT_CONFIG.domain.pages.notifications);
  expect(page.total).toBe(ids.length);
  expect(page.items.map(item => item.bookingId)).not.toContain(ids[0]);
});

test('B-22 AC-5: the second page holds the oldest notification @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const ids = await announceMoreThanAPage(api, hotelDesks[0]!, customer);

  const response = await sendNotificationList(api, customer.accessToken, { page: 1 });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const second = await readPageBody(response);

  expect(second.page).toBe(1);
  expect(second.items.map(item => item.bookingId)).toEqual([ids[0]]);
});

test('B-22 AC-5: size limits the page to the newest notifications @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const ids = await announceToCustomer(api, {
    desk: hotelDesks[0]!,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });

  const response = await sendNotificationList(api, customer.accessToken, { size: 2 });
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const page = await readPageBody(response);

  expect(page).toMatchObject({ size: 2, total: 3 });
  expect(page.items.map(item => item.bookingId)).toEqual([ids[2], ids[1]]);
});

interface SizeRow {
  name: string;
  query: Record<string, number>;
  status: HttpStatus;
  field?: string;
}

const SIZE_ROWS: SizeRow[] = [
  {
    name: `size ${MAX_NOTIFICATION_SIZE}`,
    query: { size: MAX_NOTIFICATION_SIZE },
    status: HttpStatus.Ok,
  },
  {
    name: `size ${MAX_NOTIFICATION_SIZE + 1}`,
    query: { size: MAX_NOTIFICATION_SIZE + 1 },
    status: HttpStatus.Unprocessable,
    field: 'size',
  },
  { name: 'size 1', query: { size: 1 }, status: HttpStatus.Ok },
  { name: 'size 0', query: { size: 0 }, status: HttpStatus.Unprocessable, field: 'size' },
  { name: 'page -1', query: { page: -1 }, status: HttpStatus.Unprocessable, field: 'page' },
];

for (const row of SIZE_ROWS)
  test(`B-22 AC-5: ${row.name} is answered ${row.status} @BKG-NTF-001`, async ({
    api,
    customer,
  }) => {
    const response = await sendNotificationList(api, customer.accessToken, row.query);

    expect(response.status()).toBe(row.status);
    if (row.field) expect(listProblemFields(await readProblem(response))).toContain(row.field);
    else expect(((await response.json()) as { size: number }).size).toBe(row.query['size']);
  });

test('B-22 AC-5: a user without notifications has none and the bell shows 0 and no newest id @BKG-NTF-001', async ({
  api,
  customer,
}) => {
  const listed = await sendNotificationList(api, customer.accessToken);
  const polled = await sendUnread(api, customer.accessToken);
  expect(listed.status(), await listed.text()).toBe(HttpStatus.Ok);
  expect(polled.status(), await polled.text()).toBe(HttpStatus.Ok);
  const page = await readPageBody(listed);
  const unread = await readUnreadBody(polled);

  expect(page).toMatchObject({ items: [], total: 0, unreadCount: 0 });
  expect(unread).toEqual({ count: 0, latestId: null });
});

test('B-22 AC-5: GET /notifications/unread returns the count and the newest id @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  await announceToCustomer(api, {
    desk: hotelDesks[0]!,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });
  const newest = (await readNotifications(api, customer.accessToken)).items[0]!;

  const response = await sendUnread(api, customer.accessToken);
  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  const unread = await readUnreadBody(response);

  expect(unread).toEqual({ count: 3, latestId: newest.id });
});

test('B-22 AC-5: reading one notification marks it read and lowers the count by one @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  await announceToCustomer(api, {
    desk: hotelDesks[0]!,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });
  const before = await readNotifications(api, customer.accessToken);
  const target = before.items[2]!;

  const response = await sendNotificationRead(api, {
    token: customer.accessToken,
    notificationId: target.id,
  });

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({ id: target.id, read: true });
  const after = await readNotifications(api, customer.accessToken);
  expect(after.unreadCount).toBe(2);
  expect(after.items.map(item => item.read)).toEqual([false, false, true]);
  expect(await readUnread(api, customer.accessToken)).toEqual({
    count: 2,
    latestId: before.items[0]!.id,
  });
});

test('B-22 AC-5: reading a read notification again keeps it read and the count @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  await announceToCustomer(api, {
    desk: hotelDesks[0]!,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });
  const target = (await readNotifications(api, customer.accessToken)).items[0]!;
  const call = { token: customer.accessToken, notificationId: target.id };
  expect((await sendNotificationRead(api, call)).status()).toBe(HttpStatus.Ok);

  const again = await sendNotificationRead(api, call);

  expect(again.status(), await again.text()).toBe(HttpStatus.Ok);
  expect(await again.json()).toMatchObject({ id: target.id, read: true });
  expect((await readUnread(api, customer.accessToken)).count).toBe(2);
});

test('B-22 AC-5: read-all answers 204 and sets the count to 0 @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  await announceToCustomer(api, {
    desk: hotelDesks[0]!,
    customer,
    days: DAYS_OF_THREE,
    settle: true,
  });
  const newest = (await readNotifications(api, customer.accessToken)).items[0]!;

  const response = await sendReadAll(api, customer.accessToken);

  expect(response.status()).toBe(HttpStatus.NoContent);
  expect(await readUnread(api, customer.accessToken)).toEqual({ count: 0, latestId: newest.id });
  const page = await readNotifications(api, customer.accessToken);
  expect(page.unreadCount).toBe(0);
  expect(page.items.map(item => item.read)).toEqual([true, true, true]);
});

test('B-22 AC-5: a receptionist reads one of their notifications and then all @BKG-NTF-001', async ({
  api,
  customer,
  hotelDesks,
}) => {
  const desk = hotelDesks[0]!;
  await bookAtHotelOf(api, { customer, desk });
  await bookAtHotelOf(api, { customer, desk, fromToday: NOTIFIED_LATER_FROM_TODAY });
  await expect.poll(async () => (await readUnread(api, desk.token)).count).toBe(2);

  const one = await sendNotificationRead(api, {
    token: desk.token,
    notificationId: (await readNotifications(api, desk.token)).items[0]!.id,
  });

  expect(one.status(), await one.text()).toBe(HttpStatus.Ok);
  expect((await readUnread(api, desk.token)).count).toBe(1);
  const all = await sendReadAll(api, desk.token);
  expect(all.status()).toBe(HttpStatus.NoContent);
  expect((await readUnread(api, desk.token)).count).toBe(0);
});
