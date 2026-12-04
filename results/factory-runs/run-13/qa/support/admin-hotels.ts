import type { APIRequestContext } from '@playwright/test';
import { PRODUCT_CONFIG } from './product.ts';
import { createHotel, type AdminHotel, type HotelDesk } from './hotels.ts';

const NAME_NUMBER_WIDTH = 2;
const LONG_NAME_WORD = 'Prospekt';

/** The API and the desk that adds hotels as an admin does. */
export interface HotelAdder {
  api: APIRequestContext;
  desk: HotelDesk;
}

/** `<prefix> 01`, `<prefix> 02` …: names that sort in the order of their numbers and share one prefix a test shows its hotels by. */
export function buildNumberedName(prefix: string, number: number): string {
  return `${prefix} ${String(number).padStart(NAME_NUMBER_WIDTH, '0')}`;
}

/** Adds `count` hotels named `<prefix> 01` … in the order of their numbers (the cleanup of the desk removes them). */
export async function createNumberedHotels(
  adder: HotelAdder,
  prefix: string,
  count: number
): Promise<AdminHotel[]> {
  const hotels: AdminHotel[] = [];
  for (let number = 1; number <= count; number++)
    hotels.push(
      await createHotel(adder.api, adder.desk, { name: buildNumberedName(prefix, number) })
    );
  return hotels;
}

/** The longest name a hotel may have, made of words, after the prefix. */
export function buildLongestName(prefix: string): string {
  const limit = PRODUCT_CONFIG.fields.shortTextMaxLength;
  let name = prefix;
  while (name.length + LONG_NAME_WORD.length + 1 <= limit) name += ` ${LONG_NAME_WORD}`;
  return name;
}
