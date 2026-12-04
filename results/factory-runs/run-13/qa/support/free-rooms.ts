import { randomInt } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { buildLetterToken } from './hotels.ts';
import { hasStatus, HttpStatus } from './http.ts';
import type { Photo } from './hotels.ts';
import { buildStay, type Stay } from './dates.ts';

const PHONE_DIGITS = 9;
const PHONE_PREFIX = '+380';
const DECIMAL_BASE = 10;
const PHONE_MAX = DECIMAL_BASE ** PHONE_DIGITS;

/** A room offer as the public search answers (contract `RoomOffer`). */
export interface RoomOffer {
  id: string;
  name: string;
  category: string;
  description: string;
  roomsCount: number;
  capacity: number;
  area: number;
  features: string[];
  photos: Photo[];
  pricePerNight: { amount: number; currency: string };
  nights: number;
  total: { amount: number; currency: string };
}

export interface OfferPage {
  items: RoomOffer[];
  total: number;
  page: number;
  size: number;
}

/** The public details of a hotel (contract `HotelDetails`). */
export interface HotelDetails {
  id: string;
  name: string;
  city: string;
  country: string;
  stars: number;
  description: string;
  amenities: string[];
  photos: Photo[];
  timeZone: string;
  checkInTime: string;
  mapLink: string;
  location: { latitude: number; longitude: number };
  score: number | null;
  reviewCount: number | null;
  categories: string[];
}

export enum StoredStatus {
  Requested = 'REQUESTED',
  NeedsCall = 'NEEDS_CALL',
  Confirmed = 'CONFIRMED',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
}

export interface TestBookingBody {
  roomId: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  status: StoredStatus;
  rejectionReason?: string;
  visitor?: { firstName: string; lastName: string; phone: string };
  createdAt?: string;
}

/** What a booking of test support is about: its stay, and what differs from a valid default. */
export type BookingDetails = Stay &
  Partial<Omit<TestBookingBody, 'roomId' | 'checkIn' | 'checkOut'>>;

/** GET /hotels/{id} without a session, answered as it is. */
export async function sendHotelDetails(
  api: APIRequestContext,
  hotelId: string
): Promise<APIResponse> {
  return api.get(`hotels/${hotelId}`);
}

/** GET /hotels/{id}/rooms with a query, answered as it is (public). */
export async function sendFreeRooms(
  api: APIRequestContext,
  hotelId: string,
  query: Record<string, string | number>
): Promise<APIResponse> {
  return api.get(`hotels/${hotelId}/rooms`, { params: query });
}

/** A search of free rooms: the stay, and the guests (one unless said), a bucket and a category. */
export type SearchQuery = Stay & { guests?: number; rooms?: string; category?: string };

/** What a search answered: the response (its status is the test's to assert) and its page, empty unless 200. */
export interface FetchedOffers {
  response: APIResponse;
  offers: OfferPage;
}

const EMPTY_OFFERS: OfferPage = { items: [], total: 0, page: 0, size: 0 };

/** The search with one guest unless the query says more: the response and the page it carries. */
export async function fetchFreeRooms(
  api: APIRequestContext,
  hotelId: string,
  query: SearchQuery
): Promise<FetchedOffers> {
  const response = await sendFreeRooms(api, hotelId, { guests: 1, ...query });
  const offers = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as OfferPage)
    : EMPTY_OFFERS;
  return { response, offers };
}

/** The ids of the offers of a page, in the order the page lists them. */
export function listOfferIds(page: OfferPage): string[] {
  return page.items.map(offer => offer.id);
}

/** A phone of the product's country in the form DEF-ACC-10 accepts, new each time. */
export function buildPhone(): string {
  const digits = String(randomInt(PHONE_MAX)).padStart(PHONE_DIGITS, '0');
  return `${PHONE_PREFIX}${digits}`;
}

/** A valid body of a booking for a visitor (no account) of a room, stay and state. */
export function buildTestBooking(roomId: string, details: BookingDetails): TestBookingBody {
  return {
    roomId,
    guests: 1,
    status: StoredStatus.Confirmed,
    visitor: { firstName: 'Qa', lastName: buildLetterToken(), phone: buildPhone() },
    ...details,
  };
}

/** POST /test/bookings with any body, answered as it is: once, so a 500 shows. */
export async function sendTestBookingOnce(
  api: APIRequestContext,
  data: unknown
): Promise<APIResponse> {
  return api.post('test/bookings', { data });
}

const SERVER_ERROR_RETRIES = 2;

/**
 * POST /test/bookings for the tests whose subject is something else than a server error: a
 * 500 is sent again (up to twice), because the product answers it for valid bookings now and
 * then while other requests run (the load test of AC-6 reports it from `sendTestBookingOnce`).
 * Any other answer, and a 500 that lasts, is returned as it is.
 */
async function sendTestBooking(api: APIRequestContext, data: unknown): Promise<APIResponse> {
  let response = await sendTestBookingOnce(api, data);
  for (
    let retry = 0;
    retry < SERVER_ERROR_RETRIES && hasStatus(response, HttpStatus.InternalServerError);
    retry++
  )
    response = await sendTestBookingOnce(api, data);
  return response;
}

/** Creates a booking through test support, asserts it was created (201) and returns its id. */
export async function createTestBooking(
  api: APIRequestContext,
  roomId: string,
  details: BookingDetails
): Promise<string> {
  const response = await sendTestBooking(api, buildTestBooking(roomId, details));
  expect(response.status(), `POST /test/bookings: ${await response.text()}`).toBe(
    HttpStatus.Created
  );
  return ((await response.json()) as { id: string }).id;
}

/** What GET /hotels/{id} answered: the response (its status is the test's to assert) and the details it carries. */
export interface FetchedDetails {
  response: APIResponse;
  details: HotelDetails;
}

/** The public details of a hotel: the response and its body (read only when the status is 200). */
export async function fetchHotelDetails(
  api: APIRequestContext,
  hotelId: string
): Promise<FetchedDetails> {
  const response = await sendHotelDetails(api, hotelId);
  const details = hasStatus(response, HttpStatus.Ok)
    ? ((await response.json()) as HotelDetails)
    : ({} as HotelDetails);
  return { response, details };
}

/** The cheapest offer of a page; throws when the page offers nothing. */
export function readFirstOffer(page: OfferPage): RoomOffer {
  const [offer] = page.items;
  if (!offer) throw new Error('The search offered no room');
  return offer;
}

/** How many days ahead the stays of the offer tests start: far from today's edge of the period rule. */
export const OFFER_FROM_TODAY_DAYS = 20;

/** The nights of the stays of the offer tests. */
export const OFFER_NIGHTS = 3;

/** The stay the offer tests search for: `OFFER_NIGHTS` nights from `OFFER_FROM_TODAY_DAYS` days ahead in the hotel zone. */
export function buildOfferStay(timeZone: string): Stay {
  return buildStay({ fromToday: OFFER_FROM_TODAY_DAYS, nights: OFFER_NIGHTS, timeZone });
}
