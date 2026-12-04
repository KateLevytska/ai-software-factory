import { readBooking } from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { hasStatus, HttpStatus, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';
import {
  createReview,
  createReviewableBooking,
  readBookingFlags,
  readPageScore,
  sendReviewCreate,
} from '../support/reviews.ts';

const FAR_FUTURE_DAYS = 30;
const RUNNING_STAY = { fromToday: -1, nights: 3 };
const PAST_STAY = { fromToday: -10, nights: 2 };
const FIRST_STARS = 5;
const SECOND_STARS = 1;

/** Every state a booking is in that is not COMPLETED, with the stay that gives it (days from today, nights). */
const UNREVIEWABLE_STATE_ROWS = [
  { name: 'REQUESTED', status: StoredStatus.Requested, stay: { fromToday: FAR_FUTURE_DAYS } },
  { name: 'NEEDS_CALL', status: StoredStatus.NeedsCall, stay: { fromToday: FAR_FUTURE_DAYS } },
  { name: 'CONFIRMED', status: StoredStatus.Confirmed, stay: { fromToday: FAR_FUTURE_DAYS } },
  { name: 'IN_PROGRESS', status: StoredStatus.Confirmed, stay: RUNNING_STAY },
  { name: 'REJECTED', status: StoredStatus.Rejected, stay: { fromToday: FAR_FUTURE_DAYS } },
  { name: 'CANCELLED', status: StoredStatus.Cancelled, stay: { fromToday: FAR_FUTURE_DAYS } },
  { name: 'REQUESTED with its stay over', status: StoredStatus.Requested, stay: PAST_STAY },
].map(row => ({ ...row, shown: row.name.split(' ')[0] }));

for (const row of UNREVIEWABLE_STATE_ROWS) {
  test(`B-17 AC-3: a review of a ${row.name} booking is 409 naming BKG-REV-001 and nothing is stored @BKG-REV-001 @BKG-LC-001`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const bookingId = await createReviewableBooking(api, stayRoom, {
      customerId: customer.user.id,
      status: row.status,
      ...row.stay,
    });
    // The row is only a proof of its state when the product reads the booking in that state.
    expect((await readBooking(api, customer.accessToken, bookingId)).status).toBe(row.shown);

    const response = await sendReviewCreate(
      api,
      { token: customer.accessToken, bookingId },
      { rating: FIRST_STARS, comment: 'Too early' }
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Conflict);
    expect((await readProblem(response)).rule).toBe(RuleId.BkgRev001);
    expect((await readBookingFlags(api, customer.accessToken, bookingId)).hasReview).toBe(false);
    expect((await readPageScore(api, stayRoom.hotel.id)).reviewCount).toBeNull();
  });
}

test('B-17 AC-3: a second review of the same booking is 409 naming BKG-REV-001 and the first one stays @BKG-REV-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  const target = { token: customer.accessToken, bookingId };
  await createReview(api, target, { rating: FIRST_STARS });

  const second = await sendReviewCreate(api, target, {
    rating: SECOND_STARS,
    comment: 'Changed my mind',
  });

  expect(second.status(), await second.text()).toBe(HttpStatus.Conflict);
  expect((await readProblem(second)).rule).toBe(RuleId.BkgRev001);
  // The second review would have lowered the mean to 3 and counted twice.
  const shown = await readPageScore(api, stayRoom.hotel.id);
  expect(shown.response.status()).toBe(HttpStatus.Ok);
  expect({ score: shown.score, reviewCount: shown.reviewCount }).toEqual({
    score: FIRST_STARS,
    reviewCount: 1,
  });
});

test('B-17 AC-3: of two concurrent first reviews of one booking exactly one is accepted @BKG-REV-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  test.setTimeout(30_000);
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  const target = { token: customer.accessToken, bookingId };

  const responses = await Promise.all([
    sendReviewCreate(api, target, { rating: FIRST_STARS }),
    sendReviewCreate(api, target, { rating: SECOND_STARS }),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Conflict,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Conflict));
  expect((await readProblem(refused!)).rule).toBe(RuleId.BkgRev001);
  expect((await readPageScore(api, stayRoom.hotel.id)).reviewCount).toBe(1);
});
