import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { buildTextOfLength } from '../support/registration.ts';
import { RuleId } from '../support/rule-id.ts';
import {
  createReviewableBooking,
  RATING_MAX,
  RATING_MIN,
  readBookingFlags,
  readPageScore,
  sendReviewCreate,
  type ReviewView,
} from '../support/reviews.ts';

const COMMENT_MAX = PRODUCT_CONFIG.domain.reviews.commentMaxLength;
const NON_INTEGER_RATING = 3.5;

/** The fields of a review: an answer to a review with neither names one of them. */
const REVIEW_FIELDS = ['rating', 'comment'];

/** Bodies that carry neither stars nor a comment; an empty body is the one the domain says names BKG-REV-001. */
const EMPTY_ROWS: { name: string; body: object; rule?: RuleId }[] = [
  { name: 'an empty body', body: {}, rule: RuleId.BkgRev001 },
  { name: 'an empty comment', body: { comment: '' } },
];

/** Stars outside the scale, or not whole numbers, and the field the answer must name. */
const RATING_ROWS = [
  { name: `${RATING_MIN - 1}, one below the lowest`, rating: RATING_MIN - 1 },
  { name: `${RATING_MAX + 1}, one above the highest`, rating: RATING_MAX + 1 },
  { name: `${NON_INTEGER_RATING}, not a whole number`, rating: NON_INTEGER_RATING },
];

/** Stars at the two ends of the scale, accepted. */
const ACCEPTED_RATING_ROWS = [
  { name: 'the lowest', rating: RATING_MIN },
  { name: 'the highest', rating: RATING_MAX },
];

for (const row of EMPTY_ROWS) {
  test(`B-17 AC-2: ${row.name} (neither stars nor comment) is 422 and leaves the booking without a review @BKG-REV-001`, async ({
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

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    const problem = await readProblem(response);
    expect(listProblemFields(problem).some(field => REVIEW_FIELDS.includes(field))).toBe(true);
    if (row.rule) expect(problem.rule).toBe(row.rule);
    expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
      hasReview: false,
      canReview: true,
    });
  });
}

for (const row of RATING_ROWS) {
  test(`B-17 AC-2: stars ${row.name} are 422 at rating and no review is stored @BKG-REV-001`, async ({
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
      { rating: row.rating, comment: 'A comment that is fine' }
    );

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('rating');
    expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
      hasReview: false,
      canReview: true,
    });
    expect((await readPageScore(api, stayRoom.hotel.id)).reviewCount).toBeNull();
  });
}

for (const row of ACCEPTED_RATING_ROWS) {
  test(`B-17 AC-2: ${row.name} stars of the scale (${row.rating}) are accepted @BKG-REV-001`, async ({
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
      { rating: row.rating }
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Created);
    expect(((await response.json()) as ReviewView).rating).toBe(row.rating);
  });
}

test('B-17 AC-2: a comment of exactly the longest length is accepted and returned whole @BKG-REV-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  const comment = buildTextOfLength(COMMENT_MAX);
  expect(comment).toHaveLength(COMMENT_MAX);

  const response = await sendReviewCreate(
    api,
    { token: customer.accessToken, bookingId },
    { comment }
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Created);
  expect(((await response.json()) as ReviewView).comment).toBe(comment);
});

test('B-17 AC-2: a comment one character over the longest length is 422 at comment and no review is stored @BKG-REV-001', async ({
  api,
  customer,
  stayRoom,
}) => {
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  const comment = buildTextOfLength(COMMENT_MAX + 1);
  expect(comment).toHaveLength(COMMENT_MAX + 1);

  const response = await sendReviewCreate(
    api,
    { token: customer.accessToken, bookingId },
    { rating: RATING_MAX, comment }
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(listProblemFields(await readProblem(response))).toContain('comment');
  expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
    hasReview: false,
    canReview: true,
  });
});
