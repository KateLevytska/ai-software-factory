// BKG-EVT-001: events written with their change, delivered after the commit, retried until processed.
import { describe, expect, it } from 'vitest';
import { runOutboxRound, startOutboxWorker, type OutboxConsumer } from '../../src/core/outbox.ts';
import { testApp } from '../support/app.ts';
import { book, call, createHotelWithRoom, getDate, registerCustomer } from '../support/data.ts';

describe('the outbox', () => {
  it('B-09 AC-5: a consumer that fails leaves the event for the next round and the booking untouched @BKG-EVT-001', async () => {
    const app = await testApp();
    await call(app, { method: 'POST', url: '/test/outbox', expected: 200 });
    const { roomId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(2),
      checkOut: getDate(3),
    });
    const seen: string[] = [];
    const failing: OutboxConsumer = {
      consume: async (_trx, event) => {
        seen.push(event.bookingId);
        throw new Error('the consumer is down');
      },
      deliver: async () => undefined,
    };
    const { db } = app.deps;
    expect(await runOutboxRound(db, failing, () => new Date('2027-03-01T10:00:00Z'))).toBe(0);
    expect(seen).toEqual([booking.id]);
    const event = await db
      .selectFrom('booking_events')
      .select(['attempts', 'processed_at'])
      .where('booking_id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(event).toMatchObject({ attempts: 1, processed_at: null });
    await call(app, { method: 'POST', url: '/test/outbox', expected: 200 });
    const read = await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: customer.token,
    });
    expect(read).toMatchObject({ status: 'REQUESTED' });
  });

  it('runs rounds on an interval and stops', async () => {
    const rounds: number[] = [];
    const stop = startOutboxWorker(
      async () => rounds.push(1),
      1,
      () => undefined
    );
    await expect.poll(() => rounds.length).toBeGreaterThan(0);
    stop();
  });
});
