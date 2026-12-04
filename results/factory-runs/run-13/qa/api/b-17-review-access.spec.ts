import { AccountRole } from '../support/accounts.ts';
import { test } from '../support/fixtures/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { createCustomerWithPhone } from '../support/bookings.ts';
import { NO_SESSION_ROWS, createSignedInUser } from '../support/profile.ts';
import { createReviewableBooking, readBookingFlags, sendReviewCreate } from '../support/reviews.ts';

const DENIED_STARS = 4;
const REVIEW_DENIED_ROLES = [AccountRole.Receptionist, AccountRole.Admin];

for (const row of NO_SESSION_ROWS) {
  test(`B-17 AC-4: a review with ${row.name} is 401 and the booking can still be reviewed @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const bookingId = await createReviewableBooking(api, stayRoom, {
      customerId: customer.user.id,
    });

    const refused = await sendReviewCreate(
      api,
      { token: await row.buildToken(api, made), bookingId },
      { rating: DENIED_STARS }
    );

    expect(refused.status()).toBe(HttpStatus.Unauthorized);
    expect((await readProblem(refused)).status).toBe(HttpStatus.Unauthorized);
    expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
      hasReview: false,
      canReview: true,
    });
  });
}

for (const role of REVIEW_DENIED_ROLES) {
  test(`B-17 AC-4: a ${role} gets 403 on a review and the booking can still be reviewed @BKG-AUTH-001`, async ({
    api,
    made,
    customer,
    stayRoom,
  }) => {
    const bookingId = await createReviewableBooking(api, stayRoom, {
      customerId: customer.user.id,
    });
    const staff = await createSignedInUser(api, made, role);

    const refused = await sendReviewCreate(
      api,
      { token: staff.token, bookingId },
      { rating: DENIED_STARS }
    );

    expect(refused.status()).toBe(HttpStatus.Forbidden);
    expect((await readProblem(refused)).status).toBe(HttpStatus.Forbidden);
    expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
      hasReview: false,
      canReview: true,
    });
  });
}

test("B-17 AC-4: another customer's booking is 404 and its owner can still review it @BKG-AUTH-001", async ({
  api,
  made,
  customer,
  stayRoom,
}) => {
  const bookingId = await createReviewableBooking(api, stayRoom, { customerId: customer.user.id });
  const stranger = await createCustomerWithPhone(api, made);

  const refused = await sendReviewCreate(
    api,
    { token: stranger.accessToken, bookingId },
    { rating: DENIED_STARS }
  );

  expect(refused.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(refused)).status).toBe(HttpStatus.NotFound);
  expect(await readBookingFlags(api, customer.accessToken, bookingId)).toEqual({
    hasReview: false,
    canReview: true,
  });
});
