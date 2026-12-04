import type { DeskStay } from './desk.ts';
import { StoredStatus } from './free-rooms.ts';

/** Days from the hotel's today of the stays the desk's page tests list: near, far, past and far ahead. */
export const RECEPTION_NEAR_DAY = 10;
export const RECEPTION_FAR_DAY = 20;
export const RECEPTION_PAST_DAY = -5;
export const RECEPTION_FAR_FUTURE_DAY = 30;

/** A stay of one night, the length the page tests use unless they are about the nights. */
export const RECEPTION_ONE_NIGHT = 1;

/** The length of the stay a test of the card's dates and nights uses. */
export const RECEPTION_STAY_NIGHTS = 2;

/** A phone a customer of a test has (international form). */
export const RECEPTION_PHONE = '+380671234567';

/** A CONFIRMED stay of one night that starts `fromToday` days from the hotel's today. */
export function buildConfirmedStay(fromToday: number): DeskStay {
  return { status: StoredStatus.Confirmed, fromToday, nights: RECEPTION_ONE_NIGHT };
}
