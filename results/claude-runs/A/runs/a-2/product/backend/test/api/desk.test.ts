import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adminToken,
  call,
  createHotel,
  createReceptionist,
  createRoom,
  createTestContext,
  registerCustomer,
  stayDates,
  type TestContext,
} from '../helpers.ts';

let ctx: TestContext;
let admin: string;
let hotelId: number;
let roomId: number;
let otherRoomId: number;
let desk: { token: string; email: string };
let otherDesk: { token: string };

beforeAll(async () => {
  ctx = await createTestContext();
  admin = await adminToken(ctx);
  hotelId = (await createHotel(ctx, admin)).id;
  roomId = (await createRoom(ctx, admin, hotelId)).id;
  otherRoomId = (await createRoom(ctx, admin, hotelId, { number: '102' })).id;
  desk = await createReceptionist(ctx, admin, hotelId);
  const otherHotel = (await createHotel(ctx, admin, { name: 'Інший готель', city: 'Львів' })).id;
  otherDesk = await createReceptionist(ctx, admin, otherHotel);
});
afterAll(async () => {
  await ctx.close();
});

async function pendingBooking(inDays: number, nights = 2) {
  const customer = await registerCustomer(ctx);
  const response = await call(ctx, 'POST', '/bookings', {
    token: customer.token,
    body: { roomId, ...stayDates(ctx, inDays, nights), guests: 1 },
  });
  return { customer, booking: response.json };
}

describe('the front desk', () => {
  it('sees the bookings of its own hotel only', async () => {
    const { booking } = await pendingBooking(10);
    const list = await call(ctx, 'GET', '/desk/bookings', { token: desk.token });
    expect(list.json.items.map((item: { id: number }) => item.id)).toContain(booking.id);
    const other = await call(ctx, 'GET', '/desk/bookings', { token: otherDesk.token });
    expect(other.json.items).toHaveLength(0);
    expect((await call(ctx, 'POST', `/desk/bookings/${booking.id}/confirm`, { token: otherDesk.token })).status).toBe(404);
  });

  it('filters by dates, room, state and guest', async () => {
    const { booking, customer } = await pendingBooking(30, 3);
    const dates = stayDates(ctx, 30, 3);
    const byDates = await call(ctx, 'GET', '/desk/bookings', {
      token: desk.token,
      query: { from: dates.checkIn, to: dates.checkIn },
    });
    expect(byDates.json.items.map((item: { id: number }) => item.id)).toEqual([booking.id]);
    const byRoom = await call(ctx, 'GET', '/desk/bookings', { token: desk.token, query: { roomId: otherRoomId } });
    expect(byRoom.json.items).toHaveLength(0);
    const byGuest = await call(ctx, 'GET', '/desk/bookings', { token: desk.token, query: { guest: customer.email } });
    expect(byGuest.json.items.map((item: { id: number }) => item.id)).toEqual([booking.id]);
    const byStatus = await call(ctx, 'GET', '/desk/bookings', { token: desk.token, query: { status: 'confirmed' } });
    expect(byStatus.json.items.map((item: { id: number }) => item.id)).not.toContain(booking.id);
  });

  it('confirms, asks for a call and rejects only with a reason', async () => {
    const first = await pendingBooking(40);
    const confirmed = await call(ctx, 'POST', `/desk/bookings/${first.booking.id}/confirm`, { token: desk.token });
    expect(confirmed.json).toMatchObject({
      status: 'confirmed',
      actions: { canCancel: true, canChange: true, canConfirm: false },
    });
    expect((await call(ctx, 'POST', `/desk/bookings/${first.booking.id}/confirm`, { token: desk.token })).status).toBe(409);
    expect((await call(ctx, 'GET', '/notifications', { token: first.customer.token })).json.items[0].kind).toBe(
      'booking_confirmed',
    );

    const second = await pendingBooking(50);
    const call_ = await call(ctx, 'POST', `/desk/bookings/${second.booking.id}/request-call`, { token: desk.token });
    expect(call_.json.status).toBe('call_requested');
    const noReason = await call(ctx, 'POST', `/desk/bookings/${second.booking.id}/reject`, {
      token: desk.token,
      body: { reason: '  ' },
    });
    expect(noReason.status).toBe(422);
    expect(noReason.json.error.fields.reason).toBeTruthy();
    const rejected = await call(ctx, 'POST', `/desk/bookings/${second.booking.id}/reject`, {
      token: desk.token,
      body: { reason: 'Гість не відповідає на дзвінки' },
    });
    expect(rejected.json).toMatchObject({ status: 'rejected', rejectionReason: 'Гість не відповідає на дзвінки' });
    const seen = await call(ctx, 'GET', `/bookings/${second.booking.id}`, { token: second.customer.token });
    expect(seen.json).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Гість не відповідає на дзвінки',
      scope: 'cancelled',
    });
  });

  it('changes a confirmed booking and it stays confirmed; cancels it and tells the customer', async () => {
    const { booking, customer } = await pendingBooking(60);
    await call(ctx, 'POST', `/desk/bookings/${booking.id}/confirm`, { token: desk.token });
    const changed = await call(ctx, 'PATCH', `/desk/bookings/${booking.id}`, {
      token: desk.token,
      body: { roomId: otherRoomId, ...stayDates(ctx, 61, 2), guests: 2 },
    });
    expect(changed.json).toMatchObject({ status: 'confirmed', room: { id: otherRoomId }, guests: 2 });
    expect((await call(ctx, 'GET', '/notifications', { token: customer.token })).json.items[0].kind).toBe(
      'booking_changed_by_hotel',
    );

    const cancelled = await call(ctx, 'POST', `/desk/bookings/${booking.id}/cancel`, { token: desk.token });
    expect(cancelled.json.status).toBe('cancelled');
    expect((await call(ctx, 'GET', '/notifications', { token: customer.token })).json.items[0].kind).toBe(
      'booking_cancelled_by_hotel',
    );
  });

  it('cannot move a booking to another hotel', async () => {
    const otherHotel = (await createHotel(ctx, admin, { name: 'Третій' })).id;
    const foreignRoom = (await createRoom(ctx, admin, otherHotel)).id;
    const { booking } = await pendingBooking(70);
    await call(ctx, 'POST', `/desk/bookings/${booking.id}/confirm`, { token: desk.token });
    const moved = await call(ctx, 'PATCH', `/desk/bookings/${booking.id}`, {
      token: desk.token,
      body: { roomId: foreignRoom, ...stayDates(ctx, 70, 2), guests: 1 },
    });
    expect(moved.status).toBe(422);
    expect(moved.json.error.fields.roomId).toBeTruthy();
  });

  it('books a room for a visitor without an account and for a customer, confirmed at once', async () => {
    const visitorBooking = await call(ctx, 'POST', '/desk/bookings', {
      token: desk.token,
      body: {
        roomId,
        ...stayDates(ctx, 80, 1),
        guests: 1,
        visitor: { name: 'Петро Дзвінок', phone: '+380501112233', email: 'petro@test.ua' },
      },
    });
    expect(visitorBooking.status).toBe(201);
    expect(visitorBooking.json).toMatchObject({
      status: 'confirmed',
      createdByHotel: true,
      guest: { kind: 'visitor', name: 'Петро Дзвінок' },
    });
    expect(ctx.mailer.lastTo('petro@test.ua')?.subject).toMatch(/оформив/);

    const customer = await registerCustomer(ctx);
    const forCustomer = await call(ctx, 'POST', '/desk/bookings', {
      token: desk.token,
      body: { roomId, ...stayDates(ctx, 82, 1), guests: 1, customerEmail: customer.email },
    });
    expect(forCustomer.json).toMatchObject({ status: 'confirmed', guest: { kind: 'customer' } });
    expect((await call(ctx, 'GET', '/notifications', { token: customer.token })).json.items[0].kind).toBe(
      'booking_created_by_hotel',
    );
    const mine = await call(ctx, 'GET', '/bookings', { token: customer.token });
    expect(mine.json.map((item: { id: number }) => item.id)).toContain(forCustomer.json.id);

    const unknown = await call(ctx, 'POST', '/desk/bookings', {
      token: desk.token,
      body: { roomId, ...stayDates(ctx, 84, 1), guests: 1, customerEmail: 'nobody@test.ua' },
    });
    expect(unknown.json.error.fields.customerEmail).toBeTruthy();
    const malformed = await call(ctx, 'POST', '/desk/bookings', {
      token: desk.token,
      body: { roomId, ...stayDates(ctx, 84, 1), guests: 1, customerEmail: 'nobody@' },
    });
    expect(malformed.status).toBe(422);
  });
});
