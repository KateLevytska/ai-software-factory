import type { APIRequestContext, APIResponse } from '@playwright/test';
import {
  buildHotelStay,
  createStoredBooking,
  readBooking,
  type BookableRoom,
  type BookingView,
} from './bookings.ts';
import { StoredStatus, fetchHotelDetails } from './free-rooms.ts';
import { buildBearer, hasStatus, HttpStatus } from './http.ts';
import { PRODUCT_CONFIG } from './product.ts';
import type { SignedInCustomer } from './profile.ts';

/** The body of POST /bookings/{id}/review (contract `ReviewCreate`): stars, a comment or both. */
export interface ReviewBody {
  rating?: number;
  comment?: string;
}

/** What POST /bookings/{id}/review answers with (contract `Review`). */
export interface ReviewView {
  id: string;
  bookingId: string;
  rating: number | null;
  comment: string | null;
  createdAt: string;
}

/** The score and the number of rated reviews a hotel shows (null without a rating). */
export interface HotelScore {
  score: number | null;
  reviewCount: number | null;
}

/** Stars: the lowest, the highest and a middle one the scale allows. */
export const RATING_MIN = PRODUCT_CONFIG.fields.ratingMin;
export const RATING_MAX = PRODUCT_CONFIG.fields.ratingMax;

/** Whose review of which booking: the caller's token (none sends no session) and the booking's id. */
export interface ReviewTarget {
  token?: string;
  bookingId: string;
}

/** POST /bookings/{id}/review with any body and any (or no) token, answered as it is. */
export async function sendReviewCreate(
  api: APIRequestContext,
  target: ReviewTarget,
  data: unknown
): Promise<APIResponse> {
  return api.post(`bookings/${target.bookingId}/review`, {
    headers: target.token === undefined ? {} : buildBearer(target.token),
    data,
  });
}

/** Leaves a review the test needs as a setup: throws with the body when it was not accepted (201). */
export async function createReview(
  api: APIRequestContext,
  target: ReviewTarget,
  data: ReviewBody
): Promise<ReviewView> {
  const response = await sendReviewCreate(api, target, data);
  if (!hasStatus(response, HttpStatus.Created))
    throw new Error(
      `POST /bookings/{id}/review answered ${response.status()}: ${await response.text()}`
    );
  return (await response.json()) as ReviewView;
}

/** What a booking stored in a state `daysAgo` days before today (2 nights) is, for a customer of the room's hotel. */
export interface StoredReviewable {
  customerId: string;
  status?: StoredStatus;
  fromToday?: number;
  nights?: number;
}

const COMPLETED_FROM_TODAY = -10;
const STORED_NIGHTS = 2;
const REVIEW_REJECTION_REASON = 'Closed for repairs';

/** Stores a CONFIRMED booking whose stay is over (so it reads COMPLETED) unless the test names another state or dates. */
export async function createReviewableBooking(
  api: APIRequestContext,
  stayRoom: BookableRoom,
  options: StoredReviewable
): Promise<string> {
  const stored = await createStoredBooking(api, {
    ...buildHotelStay(
      stayRoom.hotel,
      options.fromToday ?? COMPLETED_FROM_TODAY,
      options.nights ?? STORED_NIGHTS
    ),
    roomId: stayRoom.room.id,
    customerId: options.customerId,
    guests: 1,
    status: options.status ?? StoredStatus.Confirmed,
    ...(options.status === StoredStatus.Rejected
      ? { rejectionReason: REVIEW_REJECTION_REASON }
      : {}),
  });
  return stored.id;
}

/** The booking as its customer reads it, for what a refused review must leave as it was. */
export async function readBookingFlags(
  api: APIRequestContext,
  token: string,
  bookingId: string
): Promise<Pick<BookingView, 'hasReview' | 'canReview'>> {
  const { hasReview, canReview } = await readBooking(api, token, bookingId);
  return { hasReview, canReview };
}

/** A hotel's score with the response it was read from (the test asserts its status). */
export type ScoreAnswer = HotelScore & { response: APIResponse };

/** The score of the hotel as its public page shows it. */
export async function readPageScore(api: APIRequestContext, hotelId: string): Promise<ScoreAnswer> {
  const { response, details } = await fetchHotelDetails(api, hotelId);
  return { response, score: details.score, reviewCount: details.reviewCount };
}

/** The score of the hotel as its item of the search list shows it (searched by its id). */
export async function readListScore(api: APIRequestContext, hotelId: string): Promise<ScoreAnswer> {
  const response = await api.get('hotels', { params: { hotelId } });
  const page = (await response.json()) as { items: (HotelScore & { id: string })[] };
  const card = page.items.find(item => item.id === hotelId);
  if (!card) throw new Error(`GET /hotels?hotelId= did not list the hotel ${hotelId}`);
  return { response, score: card.score, reviewCount: card.reviewCount };
}

/** How many days apart the stays of one room are, so that the stays of one test never overlap (BKG-INV-001). */
const STAY_SPACING_DAYS = 10;

/**
 * Stores one completed stay of the room for each body and leaves that review through the API as the
 * customer does; returns the booking ids in the order of the bodies.
 */
export async function createReviews(
  api: APIRequestContext,
  target: { stayRoom: BookableRoom; customer: SignedInCustomer },
  bodies: ReviewBody[]
): Promise<string[]> {
  const bookingIds: string[] = [];
  for (const [index, body] of bodies.entries()) {
    const bookingId = await createReviewableBooking(api, target.stayRoom, {
      customerId: target.customer.user.id,
      fromToday: COMPLETED_FROM_TODAY - index * STAY_SPACING_DAYS,
    });
    await createReview(api, { token: target.customer.accessToken, bookingId }, body);
    bookingIds.push(bookingId);
  }
  return bookingIds;
}
