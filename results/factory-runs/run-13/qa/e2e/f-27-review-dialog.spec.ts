import { expect, mergeTests } from '@playwright/test';
import { ReviewDialogPage } from './review-dialog.page.ts';
import { formatScore } from '../support/customer-journey.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { PLACEHOLDER_SRC } from '../support/frame-texts.ts';
import { readLoadedWidth } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { createReviews } from '../support/reviews.ts';
import {
  buildCommentCounter,
  REVIEW_COMMENT_MAX,
  createReviewStay,
  REVIEW_DIALOG_TEXT,
} from '../support/review-dialog.ts';

const test = mergeTests(browser, rooms);
const { ratingMax } = PRODUCT_CONFIG.fields;
const LOW_STARS = [1, 2];
const FINE_STARS = [3, ratingMax];
const OTHER_REVIEW_RATING = 4;
/** Far enough back that the stay reviewed through the API (10 days ago) does not overlap the dialog's own. */
const REVIEWED_STAY_DAYS = -40;
const TYPED_COMMENT = 'Чисто і тихо';

test('F-27 AC-2: the dialog shows the hotel name and its place', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(review.dialog.getByText(stay.stayRoom.hotel.name, { exact: true })).toBeVisible();
  await expect(
    review.dialog.getByText(`${stay.stayRoom.hotel.city}, ${stay.stayRoom.hotel.country}`, {
      exact: true,
    })
  ).toBeVisible();
});

test('F-27 AC-2: the dialog shows the hotel photo, not the default picture', async ({
  page,
  api,
  made,
  admin,
  createFreePhotoId,
}) => {
  const stay = await createReviewStay(
    { page, api, made, admin },
    { photoId: await createFreePhotoId() }
  );
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect.poll(() => readLoadedWidth(review.photo)).toBeGreaterThan(0);
  await expect(review.photo).not.toHaveAttribute('src', PLACEHOLDER_SRC);
});

test('F-27 AC-2: a hotel without a photo shows the default picture', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(review.photo).toHaveAttribute('src', PLACEHOLDER_SRC);
});

test('F-27 AC-2: the dialog shows the hotel score @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay(
    { page, api, made, admin },
    { fromToday: REVIEWED_STAY_DAYS }
  );
  await createReviews(api, { stayRoom: stay.stayRoom, customer: stay.customer }, [
    { rating: OTHER_REVIEW_RATING },
  ]);
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(
    review.dialog.getByText(formatScore(OTHER_REVIEW_RATING), { exact: true })
  ).toBeVisible();
});

test(`F-27 AC-2: the dialog has ${ratingMax} stars and none is chosen at first`, async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(review.stars).toHaveCount(ratingMax);
  await expect(review.dialog.getByRole('radio', { checked: true })).toHaveCount(0);
});

for (const star of LOW_STARS) {
  test(`F-27 AC-2: ${star} star(s) show an apology under the stars`, async ({
    page,
    api,
    made,
    admin,
  }) => {
    const stay = await createReviewStay({ page, api, made, admin });
    const review = new ReviewDialogPage(page);
    await review.openFor(stay.stayRoom.hotel.name);
    await expect(review.apology).toHaveCount(0);
    await review.chooseStar(star);
    await expect(review.apology).toBeVisible();
  });
}

for (const star of FINE_STARS) {
  test(`F-27 AC-2: ${star} stars show no apology`, async ({ page, api, made, admin }) => {
    const stay = await createReviewStay({ page, api, made, admin });
    const review = new ReviewDialogPage(page);
    await review.openFor(stay.stayRoom.hotel.name);
    await review.chooseStar(star);
    await expect(review.send).toBeEnabled();
    await expect(review.apology).toHaveCount(0);
  });
}

test('F-27 AC-2: the comment counter starts at zero of the limit', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(review.locateCounter(buildCommentCounter(0))).toBeVisible();
});

test('F-27 AC-2: the counter follows the typed comment', async ({ page, api, made, admin }) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.comment.fill(TYPED_COMMENT);
  await expect(review.locateCounter(buildCommentCounter(TYPED_COMMENT.length))).toBeVisible();
});

test('F-27 AC-2: a comment at the limit shows the limit hint', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.comment.fill('x'.repeat(REVIEW_COMMENT_MAX - 1));
  await expect(review.locateCounter(buildCommentCounter(REVIEW_COMMENT_MAX - 1))).toBeVisible();
  await expect(review.dialog.getByText(REVIEW_DIALOG_TEXT.limitHint)).toHaveCount(0);
  await review.comment.fill('x'.repeat(REVIEW_COMMENT_MAX));
  await expect(review.locateCounter(buildCommentCounter(REVIEW_COMMENT_MAX))).toBeVisible();
  await expect(review.dialog.getByText(REVIEW_DIALOG_TEXT.limitHint)).toBeVisible();
});

test('F-27 AC-2: a comment one past the limit is not taken', async ({ page, api, made, admin }) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.comment.fill('x'.repeat(REVIEW_COMMENT_MAX + 1));
  await expect(review.locateCounter(buildCommentCounter(REVIEW_COMMENT_MAX))).toBeVisible();
  await expect(review.comment).toHaveValue('x'.repeat(REVIEW_COMMENT_MAX));
});
