import { expect, mergeTests } from '@playwright/test';
import { ReviewDialogPage } from './review-dialog.page.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { createReview } from '../support/reviews.ts';
import { buildReviewSentText, createReviewStay } from '../support/review-dialog.ts';

const test = mergeTests(browser, rooms);
const RATING = 4;
const STAY_AHEAD_DAYS = 10;
const STAY_OVER_DAYS = -10;
const STAY_BEGUN_DAYS = -1;

const NOT_COMPLETED = [
  {
    name: 'a requested stay',
    status: StoredStatus.Requested,
    tab: JOURNEY_TEXT.upcomingTab,
    fromToday: STAY_AHEAD_DAYS,
  },
  {
    name: 'a stay waiting for a call',
    status: StoredStatus.NeedsCall,
    tab: JOURNEY_TEXT.upcomingTab,
    fromToday: STAY_AHEAD_DAYS,
  },
  {
    name: 'a confirmed stay not yet begun',
    status: StoredStatus.Confirmed,
    tab: JOURNEY_TEXT.upcomingTab,
    fromToday: STAY_AHEAD_DAYS,
  },
  {
    name: 'a confirmed stay in progress',
    status: StoredStatus.Confirmed,
    tab: JOURNEY_TEXT.upcomingTab,
    fromToday: STAY_BEGUN_DAYS,
  },
  {
    name: 'a cancelled booking',
    status: StoredStatus.Cancelled,
    tab: JOURNEY_TEXT.cancelledTab,
    fromToday: STAY_AHEAD_DAYS,
  },
  {
    name: 'a rejected booking',
    status: StoredStatus.Rejected,
    tab: JOURNEY_TEXT.cancelledTab,
    fromToday: STAY_AHEAD_DAYS,
  },
] as const;

test('F-27 AC-1: a completed booking without a review has the review action on its card @BKG-REV-001 @BKG-LC-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.bookings.open();
  await review.bookings.openTab(JOURNEY_TEXT.pastTab);
  await expect(review.bookings.locateCard(stay.stayRoom.hotel.name)).toBeVisible();
  await expect(review.bookings.locateReviewButton(stay.stayRoom.hotel.name)).toBeVisible();
  await expect(
    review.bookings.locateCard(stay.stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
  ).toHaveCount(0);
});

for (const row of NOT_COMPLETED) {
  test(`F-27 AC-1: ${row.name} has no review action @BKG-REV-001`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const stay = await createReviewStay(
      { page, api, made, admin },
      { status: row.status, fromToday: row.fromToday }
    );
    const review = new ReviewDialogPage(page);
    await review.bookings.open();
    await review.bookings.openTab(row.tab);
    await expect(review.bookings.locateCard(stay.stayRoom.hotel.name)).toBeVisible();
    await expect(review.bookings.locateReviewButton(stay.stayRoom.hotel.name)).toHaveCount(0);
    await expect(
      review.bookings.locateCard(stay.stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
    ).toHaveCount(0);
  });
}

test('F-27 AC-1: a completed booking that already has a review shows the words, not the action @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin }, { fromToday: STAY_OVER_DAYS });
  await createReview(api, { token: stay.token, bookingId: stay.bookingId }, { rating: RATING });
  const review = new ReviewDialogPage(page);
  await review.bookings.open();
  await review.bookings.openTab(JOURNEY_TEXT.pastTab);
  const card = review.bookings.locateCard(stay.stayRoom.hotel.name);
  await expect(card.getByText(JOURNEY_TEXT.reviewLeft)).toBeVisible();
  await expect(review.bookings.locateReviewButton(stay.stayRoom.hotel.name)).toHaveCount(0);
});

test('F-27 AC-1: once sent a toast thanks the customer and names the hotel', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.chooseStar(RATING);
  await review.submit();
  await expect(review.bookings.locateToast(JOURNEY_TEXT.reviewToast)).toBeVisible();
  await expect(
    page.getByText(buildReviewSentText(stay.stayRoom.hotel.name), { exact: true })
  ).toBeVisible();
  await expect(review.dialog).toBeHidden();
});

test('F-27 AC-1: the words replace the action at once and stay after a reload @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const hotelName = stay.stayRoom.hotel.name;
  const review = new ReviewDialogPage(page);
  await review.openFor(hotelName);
  await review.chooseStar(RATING);
  await review.submit();
  const card = review.bookings.locateCard(hotelName);
  await expect(card.getByText(JOURNEY_TEXT.reviewLeft)).toBeVisible();
  await expect(review.bookings.locateReviewButton(hotelName)).toHaveCount(0);

  await review.bookings.open();
  await review.bookings.openTab(JOURNEY_TEXT.pastTab);
  await expect(
    review.bookings.locateCard(hotelName).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();
  await expect(review.bookings.locateReviewButton(hotelName)).toHaveCount(0);
});
