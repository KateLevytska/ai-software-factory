// B-17 (UC-11, UC-3): POST /bookings/{bookingId}/review — one review of a COMPLETED booking by its
// owner, and the hotel's score read from it at once (BKG-REV-001, BKG-AUTH-001, BKG-LC-001).
import type { LightMyRequestResponse } from 'fastify';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { Booking, Review } from '../../../src/features/bookings/schemas.ts';
import type { HotelDetails } from '../../../src/features/hotels/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
  TODAY,
} from '../../support/app.ts';
import { buildStayAfter, createCustomer, getBooking, PHONE } from '../../support/bookings.ts';
import { insertHotel, insertRoom, openTestDb } from '../../support/db.ts';
import { buildTestBooking, getHotelPage, makeTestBooking, setNow } from '../../support/stays.ts';

const { ratingMin, ratingMax } = PRODUCT_CONFIG.fields;
const { commentMaxLength } = PRODUCT_CONFIG.domain.reviews;

type App = Awaited<ReturnType<typeof testApp>>;
type Customer = Awaited<ReturnType<typeof createCustomer>>;

const postReview = (
  app: App,
  target: { headers: Record<string, string> | undefined; bookingId: string },
  body: Record<string, unknown>
): Promise<LightMyRequestResponse> =>
  app.inject({
    method: 'POST',
    url: `/bookings/${target.bookingId}/review`,
    ...(target.headers ? { headers: target.headers } : {}),
    payload: body,
  });

/** A customer's CONFIRMED booking of a room of `hotelId` (or a new hotel), COMPLETED once the clock is after `stay.to`. */
async function createBookingOf(app: App, customer: Customer, hotelId?: string) {
  const db = openTestDb();
  const hotel = hotelId ? { id: hotelId } : await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const stay = buildStayAfter(TODAY, 1, 4);
  const made = await makeTestBooking(
    app,
    buildTestBooking(
      { roomId: room.id, customerId: customer.id, checkIn: stay.from, checkOut: stay.to },
      { status: StoredBookingStatus.Confirmed }
    )
  );
  return { db, hotelId: hotel.id, stay, bookingId: made.id };
}

/** A completed booking of a new customer. */
async function createCompletedBooking(app: App, hotelId?: string) {
  const customer = await createCustomer(app, { phone: PHONE });
  const booking = await createBookingOf(app, customer, hotelId);
  await setNow(app, `${booking.stay.to}T00:00:00Z`);
  return { customer, ...booking };
}

describe('POST /bookings/{bookingId}/review', () => {
  it('B-17 AC-1: stars, a comment or both are accepted and the booking then has a review @BKG-REV-001', async () => {
    const app = await testApp();
    const both = await createCompletedBooking(app);
    const starsOnly = await createCompletedBooking(app);
    const commentOnly = await createCompletedBooking(app);

    const first = await postReview(
      app,
      { headers: both.customer.headers, bookingId: both.bookingId },
      {
        rating: ratingMax,
        comment: '  Lovely stay.  ',
      }
    );
    const second = await postReview(
      app,
      { headers: starsOnly.customer.headers, bookingId: starsOnly.bookingId },
      {
        rating: ratingMin,
      }
    );
    const third = await postReview(
      app,
      { headers: commentOnly.customer.headers, bookingId: commentOnly.bookingId },
      {
        comment: 'Quiet.',
      }
    );

    expect(first.statusCode).toBe(201);
    expect(first.json<Review>()).toMatchObject({
      bookingId: both.bookingId,
      rating: ratingMax,
      comment: 'Lovely stay.',
    });
    expect(second.json<Review>()).toMatchObject({ rating: ratingMin, comment: null });
    expect(third.json<Review>()).toMatchObject({ rating: null, comment: 'Quiet.' });
    const booking = (await getBooking(app, both.customer.headers, both.bookingId)).json<Booking>();
    expect(booking).toMatchObject({ status: 'COMPLETED', hasReview: true, canReview: false });
    const stored = await both.db
      .selectFrom('reviews')
      .select(['rating', 'comment'])
      .where('booking_id', '=', both.bookingId)
      .execute();
    expect(stored).toEqual([{ rating: ratingMax, comment: 'Lovely stay.' }]);
  });

  it('B-17 AC-2: neither stars nor comment is a 422 and nothing is stored @BKG-REV-001', async () => {
    const app = await testApp();
    const { customer, bookingId, db } = await createCompletedBooking(app);

    const empty = await postReview(app, { headers: customer.headers, bookingId: bookingId }, {});
    const blank = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      { comment: '   ' }
    );

    expect(empty.statusCode).toBe(422);
    expect(readProblem(empty).rule).toBe(RuleId.BkgRev001);
    expect(readProblemFields(empty)).toContain('rating');
    expect(blank.statusCode).toBe(422);
    expect(readProblemFields(blank)).toContain('comment');
    const stored = await db
      .selectFrom('reviews')
      .select('id')
      .where('booking_id', '=', bookingId)
      .execute();
    expect(stored).toEqual([]);
  });

  it('B-17 AC-2: stars outside the scale and a comment above the limit are a 422 naming the field @BKG-REV-001', async () => {
    const app = await testApp();
    const { customer, bookingId } = await createCompletedBooking(app);

    const low = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      { rating: ratingMin - 1 }
    );
    const high = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      { rating: ratingMax + 1 }
    );
    const fraction = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      { rating: 2.5 }
    );
    const long = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      {
        comment: 'x'.repeat(commentMaxLength + 1),
      }
    );
    const limit = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      {
        rating: ratingMax,
        comment: 'x'.repeat(commentMaxLength),
      }
    );

    for (const response of [low, high, fraction]) {
      expect(response.statusCode).toBe(422);
      expect(readProblemFields(response)).toContain('rating');
    }
    expect(long.statusCode).toBe(422);
    expect(readProblemFields(long)).toContain('comment');
    expect(limit.statusCode).toBe(201);
  });

  it('B-17 AC-3: a booking in another state is a 409 naming the rule @BKG-REV-001 @BKG-LC-001', async () => {
    const app = await testApp();
    const customer = await createCustomer(app, { phone: PHONE });
    const confirmed = await createBookingOf(app, customer);
    const requested = await createBookingOf(app, customer);
    await requested.db
      .updateTable('bookings')
      .set({ status: StoredBookingStatus.Requested })
      .where('id', '=', requested.bookingId)
      .execute();
    await setNow(app, `${confirmed.stay.from}T00:00:00Z`);

    const beforeCheckOut = await postReview(
      app,
      { headers: customer.headers, bookingId: confirmed.bookingId },
      {
        rating: 4,
      }
    );
    await setNow(app, `${confirmed.stay.to}T00:00:00Z`);
    const neverConfirmed = await postReview(
      app,
      { headers: customer.headers, bookingId: requested.bookingId },
      {
        rating: 4,
      }
    );

    for (const response of [beforeCheckOut, neverConfirmed]) {
      expect(response.statusCode).toBe(409);
      expect(readProblem(response).rule).toBe(RuleId.BkgRev001);
    }
    const stored = await confirmed.db
      .selectFrom('reviews')
      .select('id')
      .where('booking_id', 'in', [confirmed.bookingId, requested.bookingId])
      .execute();
    expect(stored).toEqual([]);
  });

  it('B-17 AC-3: a second review is a 409 naming the rule and keeps the first @BKG-REV-001', async () => {
    const app = await testApp();
    const { customer, bookingId } = await createCompletedBooking(app);
    await postReview(app, { headers: customer.headers, bookingId: bookingId }, { rating: 5 });

    const again = await postReview(
      app,
      { headers: customer.headers, bookingId: bookingId },
      { rating: 1, comment: 'No.' }
    );

    expect(again.statusCode).toBe(409);
    expect(readProblem(again).rule).toBe(RuleId.BkgRev001);
    const first = (await getBooking(app, customer.headers, bookingId)).json<Booking>();
    expect(first.hasReview).toBe(true);
  });

  it('B-17 AC-3: of two concurrent first reviews exactly one is accepted, the other is a 409 and none a 500 @BKG-REV-001', async () => {
    const app = await testApp();
    const { customer, bookingId, db } = await createCompletedBooking(app);

    // Both pass the state check before either writes: only `uq_reviews_booking` decides, so the
    // outcome cannot depend on which request is first.
    const responses = await Promise.all([
      postReview(app, { headers: customer.headers, bookingId: bookingId }, { rating: 5 }),
      postReview(
        app,
        { headers: customer.headers, bookingId: bookingId },
        { rating: 3, comment: 'Fine.' }
      ),
    ]);

    expect(responses.map(response => response.statusCode).sort()).toEqual([201, 409]);
    const loser = responses.find(response => response.statusCode === 409);
    expect(loser && readProblem(loser).rule).toBe(RuleId.BkgRev001);
    const stored = await db
      .selectFrom('reviews')
      .select('id')
      .where('booking_id', '=', bookingId)
      .execute();
    expect(stored).toHaveLength(1);
  });

  it("B-17 AC-4: another customer's booking and an unknown one are the same 404 @BKG-AUTH-001", async () => {
    const app = await testApp();
    const { bookingId, db } = await createCompletedBooking(app);
    const stranger = await createCustomer(app, { phone: PHONE });

    const foreign = await postReview(
      app,
      { headers: stranger.headers, bookingId: bookingId },
      { rating: 5 }
    );
    const unknown = await postReview(
      app,
      { headers: stranger.headers, bookingId: crypto.randomUUID() },
      { rating: 5 }
    );
    const malformed = await postReview(
      app,
      { headers: stranger.headers, bookingId: 'not-an-id' },
      { rating: 5 }
    );

    for (const response of [foreign, unknown, malformed]) expect(response.statusCode).toBe(404);
    const stored = await db
      .selectFrom('reviews')
      .select('id')
      .where('booking_id', '=', bookingId)
      .execute();
    expect(stored).toEqual([]);
  });

  it('B-17 AC-4: without a session 401, a receptionist or an admin 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { bookingId } = await createCompletedBooking(app);
    const receptionist = await createSignedInUser(app, Role.Receptionist);
    const admin = await createSignedInUser(app, Role.Admin);

    const anonymous = await postReview(
      app,
      { headers: undefined, bookingId: bookingId },
      { rating: 5 }
    );
    const desk = await postReview(
      app,
      { headers: bearer(receptionist.session), bookingId: bookingId },
      { rating: 5 }
    );
    const owner = await postReview(
      app,
      { headers: bearer(admin.session), bookingId: bookingId },
      { rating: 5 }
    );

    expect(anonymous.statusCode).toBe(401);
    expect(desk.statusCode).toBe(403);
    expect(owner.statusCode).toBe(403);
  });

  it('B-17 AC-5: the hotel shows the mean of the stars and their count at once; a review without stars changes nothing @BKG-REV-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const first = await createCompletedBooking(app, hotel.id);
    const second = await createCompletedBooking(app, hotel.id);
    const third = await createCompletedBooking(app, hotel.id);
    const readScore = async () => (await getHotelPage(app, hotel.id)).json<HotelDetails>();

    expect(await readScore()).toMatchObject({ score: null, reviewCount: null });
    await postReview(
      app,
      { headers: first.customer.headers, bookingId: first.bookingId },
      { rating: 5 }
    );
    await postReview(
      app,
      { headers: second.customer.headers, bookingId: second.bookingId },
      { rating: 4 }
    );
    expect(await readScore()).toMatchObject({ score: 4.5, reviewCount: 2 });
    await postReview(
      app,
      { headers: third.customer.headers, bookingId: third.bookingId },
      { comment: 'Quiet.' }
    );
    expect(await readScore()).toMatchObject({ score: 4.5, reviewCount: 2 });
  });

  it('B-17 AC-1: the browser may send the review: the sendPreflight is allowed for the configured origin only', async () => {
    const app = await testApp();
    const { bookingId } = await createCompletedBooking(app);
    const sendPreflight = (origin: string) =>
      app.inject({
        method: 'OPTIONS',
        url: `/bookings/${bookingId}/review`,
        headers: {
          origin,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'authorization,content-type',
        },
      });

    const allowed = await sendPreflight(app.deps.config.corsOrigin);
    const refused = await sendPreflight('https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe(app.deps.config.corsOrigin);
    expect(allowed.headers['access-control-allow-methods']).toContain('POST');
    expect(refused.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
});
