import type { Page, Response } from '@playwright/test';
import { buildHotelStay, type BookableRoom } from './bookings.ts';
import type { Stay } from './dates.ts';
import { HttpStatus } from './http.ts';
import { readApiUrl, readBaseOrigin, type ApiRequest } from './network.ts';

/** The path the web app asks the API for a booking with. */
const BOOKINGS_PATH = '/bookings';

/** How far ahead the stay of a booking starts and how long it lasts unless a test says otherwise. */
const ROOM_STAY_FROM_TODAY = 20;
const ROOM_STAY_NIGHTS = 2;
/** The party the rooms of these tests hold: the room's capacity, so the booking is at the limit of BKG-INV-002. */
export const ROOM_GUESTS = 2;

/** The stay a test searches; `later` days further than the stay of another test of the same hotel. */
export function buildRoomStay(room: BookableRoom, later = 0, nights = ROOM_STAY_NIGHTS): Stay {
  return buildHotelStay(room.hotel, ROOM_STAY_FROM_TODAY + later, nights);
}

/** The address of the hotel page with the stay and the guests, as the app keeps them in its URL. */
export function buildHotelPath(hotelId: string, stay: Stay, guests: number): string {
  const query = new URLSearchParams({ ...stay, guests: String(guests) });
  return `/hotels/${hotelId}?${query.toString()}`;
}

/** The booking requests among the API requests a page made. */
export function listBookingPosts(requests: ApiRequest[]): ApiRequest[] {
  return requests.filter(request => request.method === 'POST' && request.path === BOOKINGS_PATH);
}

/** Waits for the answer to the page's POST /bookings. */
export async function waitForBookingResponse(page: Page): Promise<Response> {
  return page.waitForResponse(
    response =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === BOOKINGS_PATH
  );
}

/** Matches the page's request to the API's booking path, whatever host name the app calls the API by (the port tells it apart). */
function isBookingsUrl(url: URL): boolean {
  return url.port === new URL(readApiUrl()).port && url.pathname === BOOKINGS_PATH;
}

/** Holds the page's POST /bookings until the returned function is called: the request runs for as long as the test wants. */
export async function lockBookingRequests(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(isBookingsUrl, async route => {
    await released;
    await route.continue();
  });
  return release;
}

/** Answers the page's POST /bookings with a 422 that blames `field` (contract `Problem`), as the API does for a value it refuses. */
export async function createBookingRefusal(page: Page, field: string): Promise<void> {
  await page.route(isBookingsUrl, route =>
    route.fulfill({
      status: HttpStatus.Unprocessable,
      contentType: 'application/problem+json',
      headers: { 'access-control-allow-origin': readBaseOrigin() },
      body: JSON.stringify({
        title: 'Unprocessable Entity',
        status: HttpStatus.Unprocessable,
        errors: [{ field, message: 'is not valid' }],
      }),
    })
  );
}

/** The wrong phones of DEF-ACC-10 a person can type: each has something to show at the field. */
export const BAD_PHONES = [
  { name: 'without the country code', phone: '0501234567' },
  { name: 'one digit short', phone: '+38050123456' },
  { name: 'one digit long', phone: '+3805012345678' },
  { name: 'with a letter', phone: '+38050123456a' },
] as const;

/** The states of the dialog a layout is checked in: the room, the sign-in question, the phone question and the result. */
export enum BookingDialogState {
  Room = 'the room',
  SignIn = 'the sign-in question',
  Phone = 'the phone question',
  Booked = 'the booked result',
}

/** The path of the offers the hotel page asks the API for: `GET /hotels/{id}/rooms`. */
export function buildOffersPath(hotelId: string): string {
  return `/hotels/${hotelId}/rooms`;
}
