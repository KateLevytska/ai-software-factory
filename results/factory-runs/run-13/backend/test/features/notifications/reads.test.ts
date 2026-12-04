// B-22 (UC-13, UC-14): a user reads their own notifications, newest first, with the unread count, and
// marks one or all of them read; another user's is not found (BKG-NTF-001, BKG-AUTH-001).
import { describe, expect, it } from 'vitest';
import { BookingEventType } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import { bearer, createSignedInUser, readProblem, testApp, TODAY } from '../../support/app.ts';
import { createCustomer, PHONE } from '../../support/bookings.ts';
import { createMovableClock } from '../../support/clock.ts';
import { openTestDb } from '../../support/db.ts';
import { cancelDeskBookingAs, postAnswer } from '../../support/desk.ts';
import {
  getNotifications,
  getUnread,
  postRead,
  postReadAll,
  readNotifications,
  seedNotificationScene,
  runWorker,
} from '../../support/notifications.ts';

/** A scene whose customer has two notifications, a minute apart: a confirmation, then a cancellation. */
async function seedTwoNotifications() {
  const clock = createMovableClock(new Date(`${TODAY}T10:00:00Z`));
  const app = await testApp({ clock });
  const scene = await seedNotificationScene(app);
  const { headers } = scene.receptionist;
  await postAnswer(app, headers, { bookingId: scene.booking.id, answer: 'confirm' });
  await runWorker(app);
  clock.addMinutes(1);
  await cancelDeskBookingAs(app, headers, scene.booking.id);
  await runWorker(app);
  return { app, scene };
}

describe('GET /notifications, GET /notifications/unread', () => {
  it('B-22 AC-5: lists the own notifications newest first, in pages, with the unread count @BKG-NTF-001', async () => {
    const { app, scene } = await seedTwoNotifications();

    const first = await getNotifications(app, scene.customer.headers, { size: '1' });
    const second = await getNotifications(app, scene.customer.headers, { size: '1', page: '1' });
    const whole = await getNotifications(app, scene.customer.headers);

    expect(first.json()).toMatchObject({ total: 2, page: 0, size: 1, unreadCount: 2 });
    expect(first.json<{ items: unknown[] }>().items).toHaveLength(1);
    expect(first.json<{ items: { type: string }[] }>().items[0]?.type).toBe(
      BookingEventType.Cancelled
    );
    expect(second.json<{ items: { type: string }[] }>().items.map(item => item.type)).toEqual([
      BookingEventType.Confirmed,
    ]);
    expect(whole.json()).toMatchObject({ size: PRODUCT_CONFIG.domain.pages.notifications });
    const [newest] = whole.json<{ items: { createdAt: string; hotelName: string }[] }>().items;
    expect(newest).toMatchObject({ hotelName: scene.hotel.name });
    expect(newest?.createdAt).toBe(`${TODAY}T10:01:00.000Z`);
    expect((await getNotifications(app, scene.customer.headers, { size: '51' })).statusCode).toBe(
      422
    );
  });

  it('B-22 AC-5: the unread count and the newest id follow reading one and reading all @BKG-NTF-001', async () => {
    const { app, scene } = await seedTwoNotifications();
    const [newest, older] = await readNotifications(app, scene.customer.headers);
    if (!newest || !older) throw new Error('two notifications expected');
    expect((await getUnread(app, scene.customer.headers)).json()).toEqual({
      count: 2,
      latestId: newest.id,
    });

    const read = await postRead(app, scene.customer.headers, newest.id);
    const again = await postRead(app, scene.customer.headers, newest.id);

    expect(read.statusCode).toBe(200);
    expect(read.json()).toMatchObject({ id: newest.id, read: true });
    expect(again.json()).toEqual(read.json());
    expect((await getUnread(app, scene.customer.headers)).json()).toEqual({
      count: 1,
      latestId: newest.id,
    });
    const readAll = await postReadAll(app, scene.customer.headers);
    expect(readAll.statusCode).toBe(204);
    expect((await getUnread(app, scene.customer.headers)).json()).toMatchObject({ count: 0 });
    expect((await getNotifications(app, scene.customer.headers)).json()).toMatchObject({
      unreadCount: 0,
    });
    // Reading all leaves another user's unread notifications as they were.
    expect((await getUnread(app, scene.receptionist.headers)).json()).toMatchObject({ count: 1 });
  });

  it('B-22 AC-5: a user without notifications has a zero count and no newest id', async () => {
    const app = await testApp();
    const customer = await createCustomer(app, { phone: PHONE });

    const unread = await getUnread(app, customer.headers);

    expect(unread.json()).toEqual({ count: 0, latestId: null });
  });

  it('B-22 AC-6: another user’s notification is 404 and stays unread @BKG-AUTH-001', async () => {
    const { app, scene } = await seedTwoNotifications();
    const [mine] = await readNotifications(app, scene.customer.headers);
    const other = await createCustomer(app, { phone: PHONE });

    const foreign = await postRead(app, other.headers, mine?.id ?? '');
    const byStaff = await postRead(app, scene.receptionist.headers, mine?.id ?? '');
    const unknown = await postRead(app, other.headers, 'not-an-id');

    for (const response of [foreign, byStaff, unknown]) {
      expect(response.statusCode).toBe(404);
      expect(readProblem(response).status).toBe(404);
    }
    expect((await getUnread(app, scene.customer.headers)).json()).toMatchObject({ count: 2 });
    expect(await readNotifications(app, other.headers)).toEqual([]);
  });

  it('B-22 AC-6: a receptionist sees only the notifications of a hotel they serve now @BKG-NTF-001', async () => {
    const app = await testApp();
    const scene = await seedNotificationScene(app);
    await runWorker(app);
    expect(await readNotifications(app, scene.receptionist.headers)).toHaveLength(1);

    await openTestDb()
      .deleteFrom('hotel_receptionists')
      .where('user_id', '=', scene.receptionist.id)
      .execute();

    expect(await readNotifications(app, scene.receptionist.headers)).toEqual([]);
    expect((await getUnread(app, scene.receptionist.headers)).json()).toMatchObject({ count: 0 });
  });

  it('B-22 AC-6: without a session 401, an admin 403, on every operation', async () => {
    const app = await testApp();
    const admin = await createSignedInUser(app, Role.Admin);
    const id = '00000000-0000-4000-8000-000000000000';
    const calls = [
      (headers?: { authorization: string }) => getNotifications(app, headers),
      (headers?: { authorization: string }) => getUnread(app, headers),
      (headers?: { authorization: string }) => postRead(app, headers, id),
      (headers?: { authorization: string }) => postReadAll(app, headers),
    ];

    for (const call of calls) {
      expect((await call()).statusCode).toBe(401);
      expect((await call(bearer(admin.session))).statusCode).toBe(403);
    }
  });
});
