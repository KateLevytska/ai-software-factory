import type { APIRequestContext, Page } from '@playwright/test';
import { HeaderPage } from '../e2e/header.page.ts';
import { AccountRole, readSession, type Made, type TestUser } from './accounts.ts';
import { buildBookingBody, createBooking, type BookableRoom } from './bookings.ts';
import { buildIsoStayFromNextMonth, type Stay } from './dates.ts';
import { buildPhone } from './free-rooms.ts';
import { buildHotelPrefix, createOwnedHotel, createRoom, type Caller } from './hotels.ts';
import { buildCityName } from './hotels-list.ts';
import { PRODUCT_CONFIG } from './product.ts';

/** Nights, guests and prices of the hotels the customer's journeys use (whole amounts, so the price reads the same everywhere). */
export const JOURNEY_NIGHTS = 2;
export const JOURNEY_GUESTS = 2;
export const JOURNEY_PRICE = 1700;
export const JOURNEY_OTHER_PRICE = 2100;

/** Two hotels of one new city with one room each for the party, and the stay (next month, so no day of it is past) the journeys book. */
export interface Journey {
  city: string;
  stay: Stay;
  hotel: BookableRoom;
  other: BookableRoom;
}

async function createJourneyHotel(
  admin: Caller,
  made: Made,
  target: { city: string; name: string; price: number }
): Promise<BookableRoom> {
  const hotel = await createOwnedHotel(admin, made, { name: target.name, city: target.city });
  const room = await createRoom(admin, hotel.id, {
    name: `${target.name} room`,
    capacity: JOURNEY_GUESTS,
    pricePerNight: target.price,
  });
  return { hotel, room };
}

/** Adds the two hotels of a journey as the admin does; both are removed with the test's data. */
export async function createJourney(admin: Caller, made: Made): Promise<Journey> {
  const city = buildCityName();
  const prefix = buildHotelPrefix();
  const [hotel, other] = await Promise.all([
    createJourneyHotel(admin, made, { city, name: `${prefix} A`, price: JOURNEY_PRICE }),
    createJourneyHotel(admin, made, { city, name: `${prefix} B`, price: JOURNEY_OTHER_PRICE }),
  ]);
  return { city, stay: buildIsoStayFromNextMonth(JOURNEY_NIGHTS), hotel, other };
}

/** Creates a customer with a phone and signs them in through `/login` as a person does. */
export async function signInCustomer(
  page: Page,
  visit: { api: APIRequestContext; made: Made }
): Promise<TestUser & { phone: string }> {
  const phone = buildPhone();
  const user = await new HeaderPage(page).signInAs(visit, { role: AccountRole.Customer, phone });
  return { ...user, phone };
}

/** A hotel's score as a card and the hotel's page write it: one decimal in the product's locale. */
export function formatScore(score: number): string {
  return new Intl.NumberFormat(PRODUCT_CONFIG.identity.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(score);
}

/** Books the hotel's room for the stay as the customer does (through the API) and checks it was accepted: the booking a journey starts from. */
export async function createCustomerBooking(
  api: APIRequestContext,
  customer: TestUser,
  target: { room: BookableRoom; stay: Stay }
): Promise<string> {
  const booking = await createBooking(
    api,
    readSession(customer).accessToken,
    buildBookingBody(target.room.room.id, target.stay, { guests: JOURNEY_GUESTS })
  );
  return booking.id;
}
