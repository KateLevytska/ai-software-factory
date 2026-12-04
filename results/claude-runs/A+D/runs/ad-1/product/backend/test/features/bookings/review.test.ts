// B-07: one review of a completed stay, and the hotel's score (BKG-REV-001).
import { describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotelWithRoom,
  getDate,
  registerCustomer,
  type Account,
} from '../../support/data.ts';

/** A booking of the customer, confirmed and then completed by the clock. */
async function completeStay(
  app: FastifyInstance,
  setup: { roomId: string; receptionist: Account; customer: Account; days: number }
) {
  await call(app, {
    method: 'PUT',
    url: '/test/clock',
    payload: { now: '2027-03-01T10:00:00Z' },
    expected: 204,
  });
  const booking = await book(app, setup.customer, {
    roomId: setup.roomId,
    checkIn: getDate(setup.days),
    checkOut: getDate(setup.days + 1),
  });
  await call(app, {
    method: 'POST',
    url: `/desk/bookings/${booking.id}/confirm`,
    token: setup.receptionist.token,
    expected: 200,
  });
  return booking;
}

describe('B-07 reviews', () => {
  it('B-07 AC-1: a stay is reviewed only once it is completed @BKG-REV-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await completeStay(app, { roomId, receptionist, customer, days: 1 });
    const early = await call<{ rule: string }>(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/review`,
      token: customer.token,
      payload: { rating: 4 },
      expected: 409,
    });
    expect(early.rule).toBe('BKG-REV-001');
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-05T10:00:00Z' },
      expected: 204,
    });
    const review = await call(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/review`,
      token: customer.token,
      payload: { rating: 4, comment: '  Дуже добре  ' },
      expected: 201,
    });
    expect(review).toMatchObject({ rating: 4, comment: 'Дуже добре' });
    const read = await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: customer.token,
    });
    expect(read).toMatchObject({ hasReview: true, canReview: false });
  });

  it('B-07 AC-2: a second review, also at the same moment, is refused @BKG-REV-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await completeStay(app, { roomId, receptionist, customer, days: 1 });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-05T10:00:00Z' },
      expected: 204,
    });
    const send = () =>
      app.inject({
        method: 'POST',
        url: `/bookings/${booking.id}/review`,
        payload: { rating: 5 },
        headers: { authorization: `Bearer ${customer.token}` },
      });
    const answers = await Promise.all([send(), send()]);
    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 409]);
  });

  it.each([
    [{}, 'rating'],
    [{ rating: 6 }, 'rating'],
    [{ rating: 0 }, 'rating'],
    [{ comment: 'x'.repeat(501) }, 'comment'],
  ])('B-07 AC-3: the review %j is refused at %s @BKG-REV-001', async (payload, field) => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await completeStay(app, { roomId, receptionist, customer, days: 1 });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-05T10:00:00Z' },
      expected: 204,
    });
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/review`,
      token: customer.token,
      payload,
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe(field);
  });

  it('B-07 AC-4: the score is the mean of the ratings, reviews without one not counted @BKG-REV-001', async () => {
    const app = await testApp();
    const { roomId, receptionist, hotelId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const stays = [];
    for (const days of [1, 3, 5])
      stays.push(await completeStay(app, { roomId, receptionist, customer, days }));
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-10T10:00:00Z' },
      expected: 204,
    });
    const reviews = [{ rating: 5 }, { rating: 4 }, { comment: 'Без оцінки' }];
    for (const [i, stay] of stays.entries())
      await call(app, {
        method: 'POST',
        url: `/bookings/${stay.id}/review`,
        token: customer.token,
        payload: reviews[i],
        expected: 201,
      });
    const hotel = await call(app, { method: 'GET', url: `/hotels/${hotelId}`, expected: 200 });
    expect(hotel).toMatchObject({ score: 4.5, reviewCount: 2 });
  });
});
