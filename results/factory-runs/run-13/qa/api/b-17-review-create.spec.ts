import { readBooking } from '../support/bookings.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus } from '../support/http.ts';
import { expectWebClientAllowed, PREFLIGHT_OK_BELOW, sendPreflight } from '../support/network.ts';
import { generateUnknownId } from '../support/accounts.ts';
import {
  createReviewableBooking,
  readBookingFlags,
  sendReviewCreate,
  type ReviewBody,
  type ReviewView,
} from '../support/reviews.ts';

const COMMENT = 'Quiet room, friendly staff';
const RATED_STARS = 4;

/** The three shapes of a review the contract allows, and what each answers with. */
const REVIEW_SHAPE_ROWS: {
  name: string;
  body: ReviewBody;
  expected: Pick<ReviewView, 'rating' | 'comment'>;
}[] = [
  {
    name: 'stars and a comment',
    body: { rating: RATED_STARS, comment: COMMENT },
    expected: { rating: RATED_STARS, comment: COMMENT },
  },
  {
    name: 'stars only',
    body: { rating: RATED_STARS },
    expected: { rating: RATED_STARS, comment: null },
  },
  {
    name: 'a comment only',
    body: { comment: COMMENT },
    expected: { rating: null, comment: COMMENT },
  },
];

for (const row of REVIEW_SHAPE_ROWS) {
  test(`B-17 AC-1: a review of a COMPLETED booking with ${row.name} is accepted and returned @BKG-REV-001`, async ({
    api,
    customer,
    stayRoom,
  }) => {
    const bookingId = await createReviewableBooking(api, stayRoom, {
      customerId: customer.user.id,
    });

    const response = await sendReviewCreate(
      api,
      { token: customer.accessToken, bookingId },
      row.body
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    const review = (await response.json()) as ReviewView;
    expect(review).toMatchObject({ bookingId, ...row.expected });
    expect(review.id).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(review.createdAt))).toBe(false);
  });
}

test('B-17 AC-1: before the review the booking offers one, after it says it has one and offers none @BKG-REV-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
    hasReview: false,
    canReview: true,
  });

  const response = await sendReviewCreate(
    api,
    { token: customer.accessToken, bookingId },
    { rating: RATED_STARS, comment: COMMENT }
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
    hasReview: true,
    canReview: false,
  });
  expect((await readBooking(api, customer.accessToken, bookingId)).status).toBe('COMPLETED');
});

test('B-17 AC-1: the web client may send POST /bookings/{id}/review', async ({ api }) => {
  const response = await sendPreflight(api, `bookings/${generateUnknownId()}/review`, 'POST');

  expect(response.status()).toBeLessThan(PREFLIGHT_OK_BELOW);
  expectWebClientAllowed(response, 'POST');
});
