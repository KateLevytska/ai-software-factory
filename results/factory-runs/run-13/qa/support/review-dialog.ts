import type { APIRequestContext, Page } from '@playwright/test';
import { readSession, type Made } from './accounts.ts';
import { createBookableRoom, type BookableRoom } from './bookings.ts';
import { signInCustomer } from './customer-journey.ts';
import { StoredStatus } from './free-rooms.ts';
import type { Caller } from './hotels.ts';
import { PRODUCT_CONFIG } from './product.ts';
import type { SignedInCustomer } from './profile.ts';
import { createReviewableBooking } from './reviews.ts';

/** The words of the review dialog (docs/design/screens/my-bookings.md, the mockup's `#dialog-review*` states). */
export const REVIEW_DIALOG_TEXT = {
  commentLabel: 'Коментар',
  starsLabel: 'Оцінка',
  cancel: 'Скасувати',
  close: 'Закрити',
  limitHint: 'Досягнуто межі — коментар не може бути довшим',
  conflictTitle: 'Відгук залишити не можна',
  conflictAlert: 'Для цього бронювання відгук уже залишено',
  failedTitle: 'Відгук не надіслано',
} as const;

/** The longest comment the product takes (`domain.reviews.commentMaxLength`). */
export const REVIEW_COMMENT_MAX = PRODUCT_CONFIG.domain.reviews.commentMaxLength;

/** The counter under the comment as the dialog writes it. */
export function buildCommentCounter(length: number): string {
  return `${length} / ${REVIEW_COMMENT_MAX}`;
}

/** The sentence of the toast after a review is sent (my-bookings.html `#review-sent`, the hotel's name is the variable). */
export function buildReviewSentText(hotelName: string): string {
  return `Ваш відгук про «${hotelName}» опубліковано.`;
}

/** What a journey into the review dialog starts from: a customer signed in in the browser and their booking. */
export interface ReviewVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
  admin: Caller;
}

/** The hotel and booking of a stay, and the token its customer reads and reviews it with. */
export interface ReviewStay {
  stayRoom: BookableRoom;
  bookingId: string;
  token: string;
  customer: SignedInCustomer;
}

/** A customer signed in through the page and one stored booking of a new hotel (a stay that is over, unless the test says another state). */
export async function createReviewStay(
  visit: ReviewVisit,
  options: { status?: StoredStatus; fromToday?: number; photoId?: string } = {}
): Promise<ReviewStay> {
  const { photoId, ...stayOptions } = options;
  const stayRoom = await createBookableRoom(visit.admin, visit.made, {
    hotel: photoId === undefined ? {} : { photoIds: [photoId] },
  });
  const customer = await signInCustomer(visit.page, visit);
  const bookingId = await createReviewableBooking(visit.api, stayRoom, {
    customerId: customer.id,
    ...stayOptions,
  });
  const token = readSession(customer).accessToken;
  return { stayRoom, bookingId, token, customer: { user: customer, accessToken: token } };
}
