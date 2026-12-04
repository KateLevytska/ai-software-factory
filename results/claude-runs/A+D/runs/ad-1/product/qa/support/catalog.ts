// Hotels and rooms made by an admin through the admin's API, named "QA …" so the sweep finds them.
import { randomUUID } from 'node:crypto';
import type { APIRequestContext } from '@playwright/test';
import { buildAuthHeader, readSuccess, type TestAccount } from './accounts.ts';
import type { Made } from './cleanup.ts';
import { HOTEL_ZONE } from './dates.ts';

const SHORT_ID_LENGTH = 8;
const DEFAULT_STARS = 4;
const DEFAULT_CAPACITY = 2;
const DEFAULT_SIZE = 25;

export interface TestHotel {
  readonly id: string;
  readonly name: string;
  readonly city: string;
}

export interface TestRoom {
  readonly id: string;
  readonly name: string;
  readonly capacity: number;
  readonly pricePerNight: string;
}

/** A word no other test uses, for names and cities a test filters by. */
function buildUniqueWord(): string {
  return randomUUID().slice(0, SHORT_ID_LENGTH);
}

/** Where an admin copies a place's link from: input data of the hotel form, never an address the suite calls. */
const MAPS = { protocol: 'https:', host: 'www.google.com' } as const;

/** A Google Maps link to a place, as an admin pastes it; without a place when no coordinates. */
export function buildMapLink(place?: { latitude: number; longitude: number }): string {
  const path = place ? `/maps/@${place.latitude},${place.longitude},17z` : '/maps';
  return new URL(path, `${MAPS.protocol}//${MAPS.host}`).toString();
}

/** A hotel's name the sweep recognises as test data, of its own. */
export function buildHotelName(): string {
  return `QA Готель ${buildUniqueWord()}`;
}

/** A hotel's fields as the admin's form sends them: its own name and city, no link, no photos. */
export function buildHotelInput(
  options: { receptionistIds?: string[]; amenities?: string[] } = {}
): Record<string, unknown> {
  return {
    name: buildHotelName(),
    city: `QA Місто ${buildUniqueWord()}`,
    country: 'Україна',
    stars: DEFAULT_STARS,
    description: 'Готель для автоматичних перевірок.',
    amenities: options.amenities ?? [],
    timeZone: HOTEL_ZONE,
    checkInTime: '14:00',
    mapLink: null,
    receptionistIds: options.receptionistIds ?? [],
    photos: [],
  };
}

/** A hotel made by an admin: its own city, so a test lists only it. */
export async function createHotel(
  api: APIRequestContext,
  made: Made,
  options: { admin: TestAccount; receptionistIds?: string[]; amenities?: string[] }
): Promise<TestHotel> {
  const response = await api.post('admin/hotels', {
    headers: buildAuthHeader(options.admin),
    data: buildHotelInput(options),
  });
  const hotel = await readSuccess<TestHotel>(response, 'hotel');
  made.hotelIds.push(hotel.id);
  return hotel;
}

/** A room of a hotel, made by its admin. */
export async function createRoom(
  api: APIRequestContext,
  options: { admin: TestAccount; hotelId: string; capacity?: number; pricePerNight?: string }
): Promise<TestRoom> {
  const response = await api.post(`admin/hotels/${options.hotelId}/rooms`, {
    headers: buildAuthHeader(options.admin),
    data: {
      name: `QA Номер ${buildUniqueWord()}`,
      category: 'Стандарт',
      rooms: 1,
      capacity: options.capacity ?? DEFAULT_CAPACITY,
      size: DEFAULT_SIZE,
      features: [],
      description: 'Номер для автоматичних перевірок.',
      pricePerNight: options.pricePerNight ?? '1500.00',
      photos: [],
    },
  });
  return readSuccess<TestRoom>(response, 'room');
}
