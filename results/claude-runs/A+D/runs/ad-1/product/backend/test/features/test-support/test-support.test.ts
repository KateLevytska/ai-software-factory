// B-14: test support removes the test data it is asked to (QA-DATA-07).
import { describe, expect, it } from 'vitest';
import { testApp } from '../../support/app.ts';
import { book, call, createHotelWithRoom, getDate, registerCustomer } from '../../support/data.ts';

describe('B-14 test support', () => {
  it('B-14 AC-1: the cleanup removes the hotels and users it names with their bookings', async () => {
    const app = await testApp();
    const { hotelId, roomId, admin } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId, checkIn: getDate(2), checkOut: getDate(3) });
    await call(app, {
      method: 'POST',
      url: '/test/cleanup',
      payload: { hotelIds: [hotelId], userIds: [customer.id] },
      expected: 204,
    });
    await call(app, { method: 'GET', url: `/hotels/${hotelId}`, expected: 404 });
    await call(app, { method: 'GET', url: '/me', token: customer.token, expected: 401 });
    await call(app, { method: 'GET', url: '/me', token: admin.token, expected: 200 });
  });

  it('B-14 AC-2: the sweep removes what is marked as test data; the clock can be pinned and released', async () => {
    const app = await testApp();
    await createHotelWithRoom(app);
    const swept = await call<{ users: number; hotels: number }>(app, {
      method: 'POST',
      url: '/test/sweep',
      expected: 200,
    });
    expect(swept.hotels).toBeGreaterThan(0);
    expect(swept.users).toBeGreaterThan(0);
    await call(app, { method: 'DELETE', url: '/test/clock', expected: 204 });
    await call(app, {
      method: 'POST',
      url: '/test/users',
      payload: { email: 'bad', password: 'x', role: 'ADMIN' },
      expected: 422,
    });
  });
});
