import { expect, mergeTests } from '@playwright/test';
import { ReviewDialogPage } from './review-dialog.page.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { HttpStatus } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { RuleId } from '../support/rule-id.ts';
import { readBookingFlags, type ReviewView } from '../support/reviews.ts';
import { createReviewStay, REVIEW_DIALOG_TEXT } from '../support/review-dialog.ts';

const test = mergeTests(browser, rooms);
const CHOSEN_STARS = 3;
const REVIEW_COMMENT = 'Чистий номер і привітний персонал';
const REVIEW_ROUTE = /\/bookings\/[^/]+\/review$/;

test('F-27 AC-3: stars alone are sent @BKG-REV-001', async ({ page, api, made, admin }) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.chooseStar(CHOSEN_STARS);
  await expect(review.send).toBeEnabled();
  const answer = await review.submit();

  expect(answer.status()).toBe(HttpStatus.Created);
  const sent = (await answer.json()) as ReviewView;
  expect(sent.bookingId).toBe(stay.bookingId);
  expect(sent.rating).toBe(CHOSEN_STARS);
  expect(sent.comment).toBeNull();
  await expect(
    review.bookings.locateCard(stay.stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();
});

test('F-27 AC-3: a comment alone is sent @BKG-REV-001', async ({ page, api, made, admin }) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.comment.fill(REVIEW_COMMENT);
  await expect(review.send).toBeEnabled();
  await expect(review.dialog.getByRole('radio', { checked: true })).toHaveCount(0);
  const answer = await review.submit();

  expect(answer.status()).toBe(HttpStatus.Created);
  const sent = (await answer.json()) as ReviewView;
  expect(sent.bookingId).toBe(stay.bookingId);
  expect(sent.rating).toBeNull();
  expect(sent.comment).toBe(REVIEW_COMMENT);
  await expect(
    review.bookings.locateCard(stay.stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();
});

test('F-27 AC-3: stars and a comment together are sent @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.chooseStar(CHOSEN_STARS);
  await review.comment.fill(REVIEW_COMMENT);
  const sent = (await (await review.submit()).json()) as ReviewView;
  expect(sent.rating).toBe(CHOSEN_STARS);
  expect(sent.comment).toBe(REVIEW_COMMENT);
});

test('F-27 AC-3: with neither stars nor a comment the action is disabled @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await expect(review.send).toBeDisabled();
  await review.comment.fill(REVIEW_COMMENT);
  await expect(review.send).toBeEnabled();
});

test('F-27 AC-3: clearing the only comment disables the action again @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.comment.fill(REVIEW_COMMENT);
  await expect(review.send).toBeEnabled();
  await review.comment.fill('');
  await expect(review.send).toBeDisabled();
});

test('F-27 AC-3: while the review is being sent the action is busy and sends once', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const requests = recordApiRequests(page);
  let release: () => void = () => undefined;
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(REVIEW_ROUTE, async route => {
    await gate;
    await route.continue();
  });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.chooseStar(CHOSEN_STARS);
  await review.send.click();
  await expect(review.send).toBeDisabled();
  await expect(review.send).toHaveAttribute('aria-busy', 'true');
  release();
  await expect(
    review.bookings.locateCard(stay.stayRoom.hotel.name).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();
  expect(
    requests.filter(request => request.method === 'POST' && REVIEW_ROUTE.test(request.path))
  ).toHaveLength(1);
});

test('F-27 AC-3: a failed request keeps the stars and the comment and can be sent again', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  await page.route(REVIEW_ROUTE, route => route.abort(), { times: 1 });
  const review = new ReviewDialogPage(page);
  await review.openFor(stay.stayRoom.hotel.name);
  await review.chooseStar(CHOSEN_STARS);
  await review.comment.fill(REVIEW_COMMENT);
  await review.send.click();
  await expect(review.dialog.getByText(REVIEW_DIALOG_TEXT.failedTitle)).toBeVisible();
  await expect(review.locateStar(CHOSEN_STARS)).toBeChecked();
  await expect(review.comment).toHaveValue(REVIEW_COMMENT);
  await expect(review.bookings.locateToast(JOURNEY_TEXT.reviewToast)).toHaveCount(0);

  const answer = await review.submit();
  expect(answer.status()).toBe(HttpStatus.Created);
  await expect(review.bookings.locateToast(JOURNEY_TEXT.reviewToast)).toBeVisible();
});

test('F-27 AC-3: a 409 says the review cannot be left @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  const answer = await review.sendAfterReviewElsewhere(api, stay);

  expect(answer.status()).toBe(HttpStatus.Conflict);
  expect(((await answer.json()) as { rule: string }).rule).toBe(RuleId.BkgRev001);
  await expect(review.conflict).toBeVisible();
  await expect(review.conflict.getByText(REVIEW_DIALOG_TEXT.conflictAlert)).toBeVisible();
  await expect(review.conflict.getByRole('button', { name: JOURNEY_TEXT.reviewSend })).toHaveCount(
    0
  );
  await expect(review.bookings.locateToast(JOURNEY_TEXT.reviewToast)).toHaveCount(0);
});

test('F-27 AC-3: after a 409 the booking is read again and shows the review left @BKG-REV-001', async ({
  page,
  api,
  made,
  admin,
}) => {
  const stay = await createReviewStay({ page, api, made, admin });
  const review = new ReviewDialogPage(page);
  const requests = recordApiRequests(page);
  await review.sendAfterReviewElsewhere(api, stay);
  await expect(review.conflict).toBeVisible();
  await review.conflict.getByRole('button', { name: REVIEW_DIALOG_TEXT.close }).first().click();
  await expect(review.conflict).toBeHidden();

  const hotelName = stay.stayRoom.hotel.name;
  await expect(
    review.bookings.locateCard(hotelName).getByText(JOURNEY_TEXT.reviewLeft)
  ).toBeVisible();
  await expect(review.bookings.locateReviewButton(hotelName)).toHaveCount(0);
  await expect
    .poll(() => readBookingFlags(api, stay.token, stay.bookingId))
    .toEqual({ hasReview: true, canReview: false });

  // The witness: the card could say «Відгук залишено» from a local mark alone, so the list
  // must have been requested again after the refused POST.
  const sentAt = requests.findIndex(
    request => request.method === 'POST' && REVIEW_ROUTE.test(request.path)
  );
  expect(sentAt).toBeGreaterThanOrEqual(0);
  const readAgain = requests
    .slice(sentAt + 1)
    .filter(request => request.method === 'GET' && request.path.endsWith('/bookings'));
  expect(readAgain.length).toBeGreaterThanOrEqual(1);
});
