// What several features know of a booking: its states (BKG-LC-001) and the events of its changes
// (BKG-EVT-001).
import { Type } from '@sinclair/typebox';
import { OptionalText } from './validation.ts';

export enum BookingStatus {
  Requested = 'REQUESTED',
  Confirmed = 'CONFIRMED',
  NeedsCall = 'NEEDS_CALL',
  InProgress = 'IN_PROGRESS',
  Completed = 'COMPLETED',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
}

/** Stored states that hold a period (BKG-INV-001); `IN_PROGRESS` is a stored `CONFIRMED`. */
export const HOLDING_STATUSES: readonly BookingStatus[] = [
  BookingStatus.Requested,
  BookingStatus.Confirmed,
  BookingStatus.NeedsCall,
];

/** The events of a booking's changes, one per change (BKG-EVT-001). */
export enum BookingEventType {
  Created = 'BOOKING_CREATED',
  Changed = 'BOOKING_CHANGED',
  Cancelled = 'BOOKING_CANCELLED',
  Confirmed = 'BOOKING_CONFIRMED',
  CallRequested = 'BOOKING_CALL_REQUESTED',
  Rejected = 'BOOKING_REJECTED',
}

/** What every answer about a booking says of its stay (BKG-LC-001). */
export const STAY_FIELDS = {
  hotelId: Type.String(),
  hotelName: Type.String(),
  roomId: Type.String(),
  roomName: Type.String(),
  roomCategory: Type.String(),
  checkIn: Type.String(),
  checkOut: Type.String(),
  nights: Type.Integer(),
  guests: Type.Integer(),
  status: Type.Enum(BookingStatus),
  /** The front desk's reason of a rejection. */
  reason: OptionalText,
};
