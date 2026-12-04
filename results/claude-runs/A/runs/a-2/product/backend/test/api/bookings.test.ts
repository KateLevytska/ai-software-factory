import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PASSWORD,
  adminToken,
  call,
  createHotel,
  createReceptionist,
  createRoom,
  createTestContext,
  login,
  registerCustomer,
  stayDates,
  type TestContext,
} from '../helpers.ts';
import { addDays } from '../../src/core/dates.ts';
import { PRODUCT_CONFIG } from '../../src/core/product.ts';

let ctx: TestContext;
let admin: string;
let hotelId: number;
let roomId: number;
let suiteId: number;
let desk: { token: string; email: string };

beforeAll(async () => {
  ctx = await createTestContext();
  admin = await adminToken(ctx);
  hotelId = (await createHotel(ctx, admin)).id;
  roomId = (await createRoom(ctx, admin, hotelId)).id;
  suiteId = (await createRoom(ctx, admin, hotelId, { number: '501', category: 'suite', capacity: 4, pricePerNight: 6000 })).id;
  desk = await createReceptionist(ctx, admin, hotelId);
});
afterAll(async () => {
  await ctx.close();
});

const book = (token: string, body: object) => call(ctx, 'POST', '/bookings', { token, body });

describe('booking a room', () => {
  it('creates a booking that waits for the hotel, at the price of the room', async () => {
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 10, 3);
    const response = await book(customer.token, { roomId, ...dates, guests: 2 });
    expect(response.status).toBe(201);
    expect(response.json).toMatchObject({
      status: 'pending',
      nights: 3,
      pricePerNight: 2200,
      totalPrice: 6600,
      scope: 'upcoming',
      guest: { kind: 'customer' },
      actions: { canChange: true, canCancel: true, canReview: false },
    });
    expect(response.json.reference).toMatch(/^YC-\d{6}$/);
  });

  it('never gives one room to two guests for the same night', async () => {
    const first = await registerCustomer(ctx);
    const second = await registerCustomer(ctx);
    const dates = stayDates(ctx, 20, 3);
    expect((await book(first.token, { roomId, ...dates, guests: 1 })).status).toBe(201);
    const overlapping = { checkIn: addDays(dates.checkIn, 2), checkOut: addDays(dates.checkOut, 2) };
    const refused = await book(second.token, { roomId, ...overlapping, guests: 1 });
    expect(refused.status).toBe(409);
    expect(refused.json.error.code).toBe('ROOM_NOT_AVAILABLE');
    // Check-out day of one stay is the check-in day of the next.
    expect(
      (await book(second.token, { roomId, checkIn: dates.checkOut, checkOut: addDays(dates.checkOut, 1), guests: 1 })).status,
    ).toBe(201);
  });

  it('lets exactly one of many simultaneous requests win the room', async () => {
    const customers = await Promise.all(Array.from({ length: 6 }, () => registerCustomer(ctx)));
    const dates = stayDates(ctx, 40, 2);
    const results = await Promise.all(customers.map((customer) => book(customer.token, { roomId, ...dates, guests: 1 })));
    expect(results.filter((result) => result.status === 201)).toHaveLength(1);
    expect(results.filter((result) => result.status === 409)).toHaveLength(5);
  });

  it('asks a customer without a phone for one and keeps it in the profile', async () => {
    const customer = await registerCustomer(ctx, { phone: null });
    const dates = stayDates(ctx, 50, 1);
    const missing = await book(customer.token, { roomId, ...dates, guests: 1 });
    expect(missing.status).toBe(422);
    expect(missing.json.error.fields.phone).toBeTruthy();
    expect((await book(customer.token, { roomId, ...dates, guests: 1, phone: '+380931234567' })).status).toBe(201);
    expect((await call(ctx, 'GET', '/me', { token: customer.token })).json.phone).toBe('+380931234567');
  });

  it('keeps the stay rules: from today, within the window, up to the maximum nights, for the room capacity', async () => {
    const customer = await registerCustomer(ctx);
    const { windowDays, maxNights } = PRODUCT_CONFIG.domain.stay;
    const past = stayDates(ctx, -1, 2);
    expect((await book(customer.token, { roomId, ...past, guests: 1 })).json.error.fields.checkIn).toBeTruthy();
    const far = stayDates(ctx, windowDays + 1, 1);
    expect((await book(customer.token, { roomId, ...far, guests: 1 })).json.error.fields.checkIn).toBeTruthy();
    const long = stayDates(ctx, 60, maxNights + 1);
    expect((await book(customer.token, { roomId, ...long, guests: 1 })).json.error.fields.checkOut).toBeTruthy();
    const crowded = await book(customer.token, { roomId, ...stayDates(ctx, 60, 1), guests: 3 });
    expect(crowded.json.error.fields.guests).toBeTruthy();
  });

  it('is for customers only, and a guest must sign in', async () => {
    const dates = stayDates(ctx, 70, 1);
    expect((await book('', { roomId, ...dates, guests: 1 })).status).toBe(401);
    expect((await book(desk.token, { roomId, ...dates, guests: 1 })).status).toBe(403);
    expect((await book(admin, { roomId, ...dates, guests: 1 })).status).toBe(403);
  });
});

describe('changing and cancelling', () => {
  it('a change waits for the hotel again; another customer cannot see or touch the booking', async () => {
    const customer = await registerCustomer(ctx);
    const stranger = await registerCustomer(ctx);
    const booking = (await book(customer.token, { roomId, ...stayDates(ctx, 80, 2), guests: 1 })).json;
    await call(ctx, 'POST', `/desk/bookings/${booking.id}/confirm`, { token: desk.token });

    expect((await call(ctx, 'GET', `/bookings/${booking.id}`, { token: stranger.token })).status).toBe(404);
    expect((await call(ctx, 'POST', `/bookings/${booking.id}/cancel`, { token: stranger.token })).status).toBe(404);

    const moved = await call(ctx, 'PATCH', `/bookings/${booking.id}`, {
      token: customer.token,
      body: { roomId: suiteId, ...stayDates(ctx, 81, 3), guests: 3 },
    });
    expect(moved.status).toBe(200);
    expect(moved.json).toMatchObject({ status: 'pending', room: { id: suiteId }, guests: 3, totalPrice: 18000 });
  });

  it('a change may overlap the booking’s own nights', async () => {
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 90, 3);
    const booking = (await book(customer.token, { roomId, ...dates, guests: 1 })).json;
    const longer = await call(ctx, 'PATCH', `/bookings/${booking.id}`, {
      token: customer.token,
      body: { roomId, checkIn: dates.checkIn, checkOut: addDays(dates.checkOut, 1), guests: 1 },
    });
    expect(longer.status).toBe(200);
    expect(longer.json.nights).toBe(4);
  });

  it(`closes changes and cancellation ${PRODUCT_CONFIG.domain.stay.changeWindowHours} hours before check-in`, async () => {
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 100, 2);
    const booking = (await book(customer.token, { roomId, ...dates, guests: 1 })).json;
    const realNow = ctx.now();
    // 13:00 in Kyiv on the day before check-in at 14:00: 25 hours before, still open.
    ctx.setNow(`${addDays(dates.checkIn, -1)}T11:00:00Z`);
    const token = await login(ctx, customer.email, PASSWORD);
    expect((await call(ctx, 'GET', `/bookings/${booking.id}`, { token })).json.actions.canCancel).toBe(true);
    // 15:00 in Kyiv on the day before: 23 hours before, closed.
    ctx.setNow(`${addDays(dates.checkIn, -1)}T13:00:00Z`);
    const late = await call(ctx, 'POST', `/bookings/${booking.id}/cancel`, { token });
    expect(late.status).toBe(409);
    expect(late.json.error.code).toBe('CHANGE_WINDOW_CLOSED');
    ctx.setNow(realNow);
    const cancelled = await call(ctx, 'POST', `/bookings/${booking.id}/cancel`, { token: customer.token });
    expect(cancelled.json).toMatchObject({ status: 'cancelled', scope: 'cancelled' });
    // The cancelled booking frees the room.
    const other = await registerCustomer(ctx);
    expect((await book(other.token, { roomId, ...dates, guests: 1 })).status).toBe(201);
  });
});

describe('notifications', () => {
  it('tell the desk what the customer did and the customer what the desk did, in the app and by e-mail', async () => {
    const customer = await registerCustomer(ctx);
    const before = (await call(ctx, 'GET', '/notifications/unread-count', { token: desk.token })).json.unreadCount;
    const booking = (await book(customer.token, { roomId, ...stayDates(ctx, 110, 1), guests: 1 })).json;

    const deskInbox = await call(ctx, 'GET', '/notifications', { token: desk.token });
    expect(deskInbox.json.unreadCount).toBe(before + 1);
    expect(deskInbox.json.items[0]).toMatchObject({ kind: 'booking_created', bookingId: booking.id, read: false });
    expect(ctx.mailer.lastTo(desk.email)?.subject).toMatch(/Нове бронювання/);

    await call(ctx, 'POST', `/desk/bookings/${booking.id}/reject`, { token: desk.token, body: { reason: 'Ремонт у номері' } });
    const inbox = await call(ctx, 'GET', '/notifications', { token: customer.token });
    expect(inbox.json.items[0]).toMatchObject({ kind: 'booking_rejected', title: 'Бронювання відхилено' });
    expect(inbox.json.items[0].body).toContain('Ремонт у номері');
    expect(ctx.mailer.lastTo(customer.email)?.text).toContain('Ремонт у номері');

    const read = await call(ctx, 'POST', `/notifications/${inbox.json.items[0].id}/read`, { token: customer.token });
    expect(read.json.unreadCount).toBe(0);
    expect((await call(ctx, 'POST', `/notifications/${inbox.json.items[0].id}/read`, { token: desk.token })).status).toBe(404);
    expect((await call(ctx, 'POST', '/notifications/read-all', { token: desk.token })).json.unreadCount).toBe(0);
  });
});

describe('reviews', () => {
  it('after check-out a customer leaves one review that cannot be changed, and it forms the hotel score', async () => {
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 120, 2);
    const booking = (await book(customer.token, { roomId, ...dates, guests: 1 })).json;
    await call(ctx, 'POST', `/desk/bookings/${booking.id}/confirm`, { token: desk.token });

    const early = await call(ctx, 'POST', `/bookings/${booking.id}/review`, { token: customer.token, body: { stars: 5 } });
    expect(early.status).toBe(409);

    const realNow = ctx.now();
    ctx.setNow(`${dates.checkOut}T12:00:00Z`);
    const token = await login(ctx, customer.email, PASSWORD);
    const empty = await call(ctx, 'POST', `/bookings/${booking.id}/review`, { token, body: {} });
    expect(empty.status).toBe(422);
    const outOfScale = await call(ctx, 'POST', `/bookings/${booking.id}/review`, { token, body: { stars: 6 } });
    expect(outOfScale.status).toBe(422);
    const review = await call(ctx, 'POST', `/bookings/${booking.id}/review`, {
      token,
      body: { stars: 4, comment: 'Чисто і тихо' },
    });
    expect(review.status).toBe(201);
    expect(review.json).toMatchObject({
      scope: 'past',
      review: { stars: 4, comment: 'Чисто і тихо' },
      actions: { canReview: false },
    });
    const again = await call(ctx, 'POST', `/bookings/${booking.id}/review`, { token, body: { stars: 1 } });
    expect(again.status).toBe(409);
    ctx.setNow(realNow);

    const hotel = await call(ctx, 'GET', `/hotels/${hotelId}`);
    expect(hotel.json).toMatchObject({ score: 4, reviewsCount: 1 });
    expect(hotel.json.reviews[0]).toMatchObject({ stars: 4, comment: 'Чисто і тихо', author: 'Олена' });
  });
});
