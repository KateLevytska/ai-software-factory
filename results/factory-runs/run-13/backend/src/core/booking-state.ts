// What a booking is at this moment (BKG-LC-001, BKG-LC-002): the state the product shows — CONFIRMED
// becomes IN_PROGRESS and COMPLETED with the clock, nothing is written for it — and whether the
// owner may still change or cancel it. Every read of a booking, a list or a report calls these.
import { Type, type Static } from '@sinclair/typebox';
import { getClockTimeIn, type Clock } from './clock.ts';
import { formatClockTime } from './clock-time.ts';
import { DerivedBookingStatus, StoredBookingStatus } from './db-schema.ts';
import { PRODUCT_CONFIG } from './product.config.ts';
import { findInstantOf } from './zoned-time.ts';

/** The contract's BookingStatus: the five stored states and the two derived from CONFIRMED. */
export const BookingStatus = Type.Union([
  Type.Enum(StoredBookingStatus),
  Type.Enum(DerivedBookingStatus),
]);
export type BookingStatus = Static<typeof BookingStatus>;

/** What of a booking the state depends on: its stored state and the dates of its stay. */
export interface BookingTimes {
  readonly status: StoredBookingStatus;
  readonly checkIn: string;
  readonly checkOut: string;
}

/** What of the hotel the state depends on: its zone and the time guests may check in. */
export interface HotelTimes {
  readonly time_zone: string;
  /** `HH:MM` or the `HH:MM:SS` of the `time` column. */
  readonly check_in_time: string;
}

const MS_PER_HOUR = 3_600_000;

/** The states the owner and the front desk may still change or cancel a booking in (BKG-LC-002). */
const CHANGEABLE_STATUSES: readonly StoredBookingStatus[] = [
  StoredBookingStatus.Requested,
  StoredBookingStatus.NeedsCall,
  StoredBookingStatus.Confirmed,
];

/**
 * The state the product shows: a CONFIRMED booking is COMPLETED from its check-out day and IN_PROGRESS
 * from the hotel's check-in time on its check-in day, both in the hotel's zone (BKG-INV-004); any
 * other state is the stored one, whatever the clock says.
 */
export function deriveBookingStatus(
  booking: BookingTimes,
  hotel: HotelTimes,
  clock: Clock
): BookingStatus {
  if (booking.status !== StoredBookingStatus.Confirmed) return booking.status;
  const today = clock.today(hotel.time_zone);
  if (today >= booking.checkOut) return DerivedBookingStatus.Completed;
  const checkInTime = formatClockTime(hotel.check_in_time);
  const started =
    today > booking.checkIn ||
    (today === booking.checkIn && getClockTimeIn(hotel.time_zone, clock.now()) >= checkInTime);
  return started ? DerivedBookingStatus.InProgress : booking.status;
}

/**
 * BKG-LC-002: a booking may be changed or cancelled while it is REQUESTED, NEEDS_CALL or CONFIRMED and
 * at least `domain.stay.changeWindowHours` hours before the hotel's check-in time on its check-in day.
 */
export function canChangeBooking(booking: BookingTimes, hotel: HotelTimes, clock: Clock): boolean {
  if (!CHANGEABLE_STATUSES.includes(booking.status)) return false;
  const start = findInstantOf(hotel.time_zone, booking.checkIn, hotel.check_in_time);
  const lastMoment = start.getTime() - PRODUCT_CONFIG.domain.stay.changeWindowHours * MS_PER_HOUR;
  return clock.now().getTime() <= lastMoment;
}
