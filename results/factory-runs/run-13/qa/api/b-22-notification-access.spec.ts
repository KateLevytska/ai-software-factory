import type { APIRequestContext, APIResponse } from '@playwright/test';
import { AccountRole, generateUnknownId, type Made } from '../support/accounts.ts';
import { createCustomerWithPhone } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/notifications.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import {
  announceToCustomer,
  bookAtHotelOf,
  readNotifications,
  readUnread,
  sendNotificationList,
  sendNotificationRead,
  sendReadAll,
  sendUnread,
  waitForNotification,
  type NotifiedDesk,
} from '../support/notifications.ts';
import { createSignedInUser, NO_SESSION_ROWS, type SignedInCustomer } from '../support/profile.ts';

interface NotificationOperation {
  name: string;
  send: (api: APIRequestContext, token: string | undefined) => Promise<APIResponse>;
}

const NOTIFICATION_OPERATIONS: NotificationOperation[] = [
  { name: 'GET /notifications', send: (api, token) => sendNotificationList(api, token) },
  { name: 'GET /notifications/unread', send: (api, token) => sendUnread(api, token) },
  {
    name: 'POST /notifications/{notificationId}/read',
    send: (api, token) => sendNotificationRead(api, { token, notificationId: generateUnknownId() }),
  },
  { name: 'POST /notifications/read-all', send: (api, token) => sendReadAll(api, token) },
];

for (const operation of NOTIFICATION_OPERATIONS) {
  for (const row of NO_SESSION_ROWS)
    test(`B-22 AC-6: ${operation.name} with ${row.name} is 401 @BKG-AUTH-001`, async ({
      api,
      made,
    }) => {
      const token = await row.buildToken(api, made);

      const response = await operation.send(api, token);

      expect(response.status()).toBe(HttpStatus.Unauthorized);
      expect((await readProblem(response)).status).toBe(HttpStatus.Unauthorized);
    });

  test(`B-22 AC-6: ${operation.name} as an admin is 403 @BKG-NTF-001 @BKG-AUTH-001`, async ({
    api,
    admin,
  }) => {
    const response = await operation.send(api, admin.token);

    expect(response.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(response)).status).toBe(HttpStatus.Forbidden);
  });
}

test('B-22 AC-6: an admin reading a notification that exists is 403 and the notification stays unread @BKG-NTF-001 @BKG-AUTH-001', async ({
  api,
  admin,
  customer,
  hotelDesks,
}) => {
  await announceToCustomer(api, { desk: hotelDesks[0]!, customer, days: [10], settle: true });
  const notification = (await readNotifications(api, customer.accessToken)).items[0]!;

  const response = await sendNotificationRead(api, {
    token: admin.token,
    notificationId: notification.id,
  });

  expect(response.status()).toBe(HttpStatus.Forbidden);
  expect((await readNotifications(api, customer.accessToken)).items[0]).toMatchObject({
    id: notification.id,
    read: false,
  });
});

interface OwnedNotification {
  ownerToken: string;
  notificationId: string;
  readerToken: string;
}

interface NotifiedSetting {
  api: APIRequestContext;
  made: Made;
  customer: SignedInCustomer;
  hotelDesks: NotifiedDesk[];
  strangerDesk: NotifiedDesk;
}

/** A notification of the customer (a confirmation) and who else reads it. */
async function prepareCustomersNotification(
  setting: NotifiedSetting,
  reader: AccountRole
): Promise<OwnedNotification> {
  const { api, made, customer, hotelDesks, strangerDesk } = setting;
  await announceToCustomer(api, { desk: hotelDesks[0]!, customer, days: [10], settle: true });
  const notification = (await readNotifications(api, customer.accessToken)).items[0]!;
  const readerToken =
    reader === AccountRole.Receptionist
      ? strangerDesk.token
      : (await createCustomerWithPhone(api, made)).accessToken;
  return { ownerToken: customer.accessToken, notificationId: notification.id, readerToken };
}

/** A notification of a receptionist of the hotel (a new booking) and who else reads it. */
async function prepareReceptionistsNotification(
  setting: NotifiedSetting,
  reader: AccountRole
): Promise<OwnedNotification> {
  const { api, made, customer, hotelDesks, strangerDesk } = setting;
  const owner = hotelDesks[0]!;
  const booking = await bookAtHotelOf(api, { customer, desk: owner });
  const notification = await waitForNotification(api, owner, {
    bookingId: booking.id,
    type: 'BOOKING_CREATED',
  });
  const readerToken =
    reader === AccountRole.Receptionist
      ? strangerDesk.token
      : (await createSignedInUser(api, made, AccountRole.Customer)).token;
  return { ownerToken: owner.token, notificationId: notification.id, readerToken };
}

const FOREIGN_READS = [
  {
    name: 'another customer reads a customer’s notification',
    reader: AccountRole.Customer,
    prepare: prepareCustomersNotification,
  },
  {
    name: 'a receptionist reads a customer’s notification',
    reader: AccountRole.Receptionist,
    prepare: prepareCustomersNotification,
  },
  {
    name: 'a customer reads a receptionist’s notification',
    reader: AccountRole.Customer,
    prepare: prepareReceptionistsNotification,
  },
  {
    name: 'a receptionist of another hotel reads a receptionist’s notification',
    reader: AccountRole.Receptionist,
    prepare: prepareReceptionistsNotification,
  },
];

for (const row of FOREIGN_READS)
  test(`B-22 AC-6: ${row.name} gets 404 and the notification stays unread @BKG-NTF-001 @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    hotelDesks,
    strangerDesk,
  }) => {
    const owned = await row.prepare({ api, made, customer, hotelDesks, strangerDesk }, row.reader);

    const response = await sendNotificationRead(api, {
      token: owned.readerToken,
      notificationId: owned.notificationId,
    });

    expect(response.status()).toBe(HttpStatus.NotFound);
    expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
    expect((await readUnread(api, owned.ownerToken)).count).toBe(1);
    expect((await readNotifications(api, owned.readerToken)).items).toEqual([]);
  });

test('B-22 AC-6: a notification nobody has is 404 @BKG-NTF-001 @BKG-AUTH-001', async ({
  api,
  customer,
}) => {
  const response = await sendNotificationRead(api, {
    token: customer.accessToken,
    notificationId: generateUnknownId(),
  });

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-22 AC-6: a notification id that is no id is 404 @BKG-NTF-001', async ({
  api,
  customer,
}) => {
  const response = await sendNotificationRead(api, {
    token: customer.accessToken,
    notificationId: 'not-an-id',
  });

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});
