// B-09: every booking change becomes notifications and e-mails for the right people (BKG-EVT-001, BKG-NTF-001).
import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotelWithRoom,
  createStaff,
  flushEvents,
  getDate,
  registerCustomer,
} from '../../support/data.ts';

interface Notifications {
  items: { id: string; type: string; bookingId: string; reason: string | null; read: boolean }[];
  total: number;
}

describe('B-09 notifications', () => {
  it("B-09 AC-1: the customer's booking notifies the hotel's receptionists, never the customer @BKG-NTF-001 @BKG-EVT-001", async () => {
    const app = await testApp();
    const own = await createHotelWithRoom(app);
    const other = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId: own.roomId,
      checkIn: getDate(2),
      checkOut: getDate(3),
    });
    await flushEvents(app);
    await flushEvents(app);
    const desk = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications',
      token: own.receptionist.token,
      expected: 200,
    });
    expect(desk.items).toHaveLength(1);
    expect(desk.items[0]).toMatchObject({
      type: 'BOOKING_CREATED',
      bookingId: booking.id,
      read: false,
    });
    await call(app, {
      method: 'GET',
      url: `/desk/bookings/${booking.id}`,
      token: own.receptionist.token,
      expected: 200,
    });
    const elsewhere = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications',
      token: other.receptionist.token,
    });
    expect(elsewhere.total).toBe(0);
    const mine = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications',
      token: customer.token,
    });
    expect(mine.total).toBe(0);
    const mails = await call<{ items: { subject: string }[] }>(app, {
      method: 'GET',
      url: `/test/mails?to=${own.receptionist.email}`,
    });
    expect(mails.items[0]?.subject).toContain('Нове бронювання');
  });

  it('B-09 AC-2: what the desk does goes to the owner, a rejection with its reason @BKG-NTF-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(2),
      checkOut: getDate(3),
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${booking.id}/reject`,
      token: receptionist.token,
      payload: { reason: 'Ремонт' },
      expected: 200,
    });
    await flushEvents(app);
    const mine = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications',
      token: customer.token,
    });
    expect(mine.items[0]).toMatchObject({ type: 'BOOKING_REJECTED', reason: 'Ремонт' });
    const desk = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications',
      token: receptionist.token,
    });
    expect(desk.items.map(item => item.type)).toEqual(['BOOKING_CREATED']);
    const mails = await call<{ items: { text: string }[] }>(app, {
      method: 'GET',
      url: `/test/mails?to=${customer.email}`,
    });
    expect(mails.items[0]?.text).toContain('Ремонт');
  });

  it('B-09 AC-3: a user reads and marks only their own notifications @BKG-NTF-001 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    for (const days of [2, 4])
      await book(app, customer, { roomId, checkIn: getDate(days), checkOut: getDate(days + 1) });
    await flushEvents(app);
    const count = await call<{ count: number }>(app, {
      method: 'GET',
      url: '/notifications/unread-count',
      token: receptionist.token,
      expected: 200,
    });
    expect(count.count).toBe(2);
    const list = await call<Notifications>(app, {
      method: 'GET',
      url: '/notifications?size=1',
      token: receptionist.token,
    });
    expect(list.total).toBe(2);
    const first = list.items[0]?.id ?? '';
    await call(app, {
      method: 'POST',
      url: `/notifications/${first}/read`,
      token: customer.token,
      expected: 404,
    });
    await call(app, {
      method: 'POST',
      url: `/notifications/${first}/read`,
      token: receptionist.token,
      expected: 204,
    });
    expect(
      (
        await call<{ count: number }>(app, {
          method: 'GET',
          url: '/notifications/unread-count',
          token: receptionist.token,
        })
      ).count
    ).toBe(1);
    await call(app, {
      method: 'POST',
      url: '/notifications/read-all',
      token: receptionist.token,
      expected: 204,
    });
    expect(
      (
        await call<{ count: number }>(app, {
          method: 'GET',
          url: '/notifications/unread-count',
          token: receptionist.token,
        })
      ).count
    ).toBe(0);
  });

  it('B-09 AC-4: an admin has no notifications @BKG-NTF-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    await call(app, {
      method: 'GET',
      url: '/notifications/unread-count',
      token: admin.token,
      expected: 403,
    });
  });
});
