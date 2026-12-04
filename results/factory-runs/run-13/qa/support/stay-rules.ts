import { DEFAULT_NIGHTS } from './bookings.ts';
import { PRODUCT_CONFIG } from './product.ts';
import { RuleId } from './rule-id.ts';

/** The capacity of the room `createRoom` saves by default. */
export const ROOM_CAPACITY = 2;
const STAY_LIMITS = PRODUCT_CONFIG.domain.stay;

export const BAD_GUESTS = [
  { name: '0', guests: 0 },
  { name: 'negative', guests: -1 },
  { name: 'above the capacity', guests: ROOM_CAPACITY + 1 },
  { name: 'not a whole number', guests: 1.5 },
];

export const ACCEPTED_ROWS = [
  {
    name: 'guests of exactly the capacity',
    rule: RuleId.BkgInv002,
    fromToday: 30,
    nights: DEFAULT_NIGHTS,
    guests: ROOM_CAPACITY,
  },
  {
    name: 'a check-in today in the hotel zone',
    rule: RuleId.BkgInv003,
    fromToday: 0,
    nights: 1,
    guests: 1,
  },
  {
    name: 'a check-in on the last day of the booking window',
    rule: RuleId.BkgInv003,
    fromToday: STAY_LIMITS.windowDays,
    nights: 1,
    guests: 1,
  },
  {
    name: 'a stay of exactly the maximum nights',
    rule: RuleId.BkgInv003,
    fromToday: 30,
    nights: STAY_LIMITS.maxNights,
    guests: 1,
  },
];

export const BAD_STAYS = [
  { name: 'a check-in yesterday', fromToday: -1, nights: 2, field: 'checkIn' },
  { name: 'a check-out on the check-in day', fromToday: 30, nights: 0, field: 'checkOut' },
  { name: 'a check-out earlier than the check-in', fromToday: 30, nights: -1, field: 'checkOut' },
  {
    name: 'a check-in one day past the window',
    fromToday: STAY_LIMITS.windowDays + 1,
    nights: 1,
    field: 'checkIn',
  },
  {
    name: 'a stay one night longer than the maximum',
    fromToday: 30,
    nights: STAY_LIMITS.maxNights + 1,
    field: 'checkOut',
  },
];

export const MISSING_FIELDS = ['roomId', 'checkIn', 'checkOut', 'guests'];

/** The stored stay the overlap tests book against: [FIRST_DAY, FIRST_DAY + FIRST_NIGHTS) counted from the hotel's today. */
export const FIRST_DAY = 30;
export const FIRST_NIGHTS = 4;

/** Stays of the same room against the first stay [FIRST_DAY, FIRST_DAY + FIRST_NIGHTS): offsets from today and nights. */
export const OVERLAPS = [
  { name: 'by one night at its start', fromToday: FIRST_DAY - 2, nights: 3 },
  { name: 'by one night at its end', fromToday: FIRST_DAY + FIRST_NIGHTS - 1, nights: 3 },
  { name: 'exactly the same stay', fromToday: FIRST_DAY, nights: FIRST_NIGHTS },
  { name: 'inside it', fromToday: FIRST_DAY + 1, nights: 1 },
  { name: 'around it', fromToday: FIRST_DAY - 1, nights: FIRST_NIGHTS + 2 },
];

export const TOUCHING = [
  { name: 'starts on the check-out day of the booking', fromToday: FIRST_DAY + FIRST_NIGHTS },
  { name: 'ends on the check-in day of the booking', fromToday: FIRST_DAY - 2 },
];
