import { StayRangeError } from '@shared/models/stay-range-error.enum';
import { STAY_RULES } from '../stay-search.config';

/** One room offer card (a view model, not the API DTO). */
export interface RoomOfferItem {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
}

/** The stay the user searches for: [checkIn, checkOut) and party size. */
export interface RoomOfferFilterValue {
  checkIn: string;
  checkOut: string;
  guests: number;
}

export const EMPTY_ROOM_OFFER_FILTER: RoomOfferFilterValue = {
  checkIn: '',
  checkOut: '',
  guests: STAY_RULES.minGuests,
};

const STAY_ERRORS: Record<StayRangeError, string> = {
  [StayRangeError.CheckInRequired]: 'Choose a check-in date.',
  [StayRangeError.CheckOutRequired]: 'Choose a check-out date.',
  [StayRangeError.CheckInInPast]: 'Check-in cannot be in the past.',
  [StayRangeError.CheckInTooFar]: `Bookings open up to ${STAY_RULES.maxAdvanceDays} days ahead.`,
  [StayRangeError.CheckOutNotAfterCheckIn]: 'Choose at least one night.',
  [StayRangeError.StayTooLong]: `A stay can last up to ${STAY_RULES.maxNights} nights.`,
};

/** User-facing text of the room offer list (FE-TEXT-01). */
export const ROOM_OFFER_LIST_TEXT = {
  checkInLabel: 'Check-in',
  checkOutLabel: 'Check-out',
  guestsLabel: 'Guests',
  // The limits are the product's variables (DEF-VAR-01): a text never repeats a number of its own.
  guestsRange: `From ${STAY_RULES.minGuests} to ${STAY_RULES.maxGuests} guests.`,
  apply: 'Search',
  loading: 'Looking for free rooms…',
  empty: 'Nothing free for these dates. Try other dates.',
  open: 'Choose this room',
  stayErrors: STAY_ERRORS,
} as const;
