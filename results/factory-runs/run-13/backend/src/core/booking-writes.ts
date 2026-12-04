// The writes of a booking that its owner and the front desk share: the room and stay of a request,
// the change of a booking and its cancellation, each with its event in the caller's transaction
// (BKG-EVT-001), so a rollback leaves neither.
import type { Transaction } from 'kysely';
import { insertBookingEvent } from './booking-events.ts';
import {
  insertBooking,
  updateBookingRow,
  type BookingChanges,
  type NewBooking,
  type StoredBookingRow,
} from './booking-rows.ts';
import type { BookingChange } from './booking-schema.ts';
import { canChangeBooking } from './booking-state.ts';
import { BookingEventType, StoredBookingStatus, type Database } from './db-schema.ts';
import type { Deps } from './deps.ts';
import { Conflict, Forbidden, NotFound } from './errors.ts';
import { findLiveHotel } from './hotel-rows.ts';
import { isUuid } from './ids.ts';
import { PRODUCT_CONFIG } from './product.config.ts';
import { RuleId } from './rule-id.ts';
import { lockBookableRoom, NO_SUCH_ROOM } from './room-rows.ts';
import {
  buildStayRange,
  checkPartyFits,
  checkStay,
  computeStayPrice,
  countNights,
} from './stay.ts';

const NOT_CHANGEABLE = `A booking can be changed or cancelled only while it waits for the hotel, is confirmed or needs a call, and until ${PRODUCT_CONFIG.domain.stay.changeWindowHours} hours before check-in.`;
const OTHER_HOTEL = 'A booking stays in its hotel: choose a room of the same hotel.';

/** A room of a request with its hotel, read for a write: the room is locked `FOR SHARE` until the transaction ends. */
export interface LockedRoom {
  readonly room: NonNullable<Awaited<ReturnType<typeof lockBookableRoom>>>;
  readonly hotel: NonNullable<Awaited<ReturnType<typeof findLiveHotel>>>;
}

/**
 * The room of a request, so a change of its capacity or its deletion waits for the booking and the
 * booking for it (BKG-INV-002, BKG-RES-003); an unknown, malformed or deleted room is a 404.
 */
export async function lockRoomOfRequest(
  trx: Transaction<Database>,
  roomId: string
): Promise<LockedRoom> {
  const room = isUuid(roomId) ? await lockBookableRoom(trx, roomId) : undefined;
  const hotel = room ? await findLiveHotel(trx, room.hotel_id) : undefined;
  if (!room || !hotel) throw new NotFound(NO_SUCH_ROOM);
  return { room, hotel };
}

/** The checks a new booking and a change share (BKG-INV-002, BKG-INV-003, BKG-INV-004), and the room's prices of this moment. */
export function checkStayOfRequest(
  deps: Deps,
  locked: LockedRoom,
  input: BookingChange
): Required<Omit<BookingChanges, 'status'>> {
  const { room, hotel } = locked;
  checkStay(deps.clock.today(hotel.time_zone), input.checkIn, input.checkOut);
  checkPartyFits(room.capacity, input.guests);
  return {
    room_id: room.id,
    stay: buildStayRange(input.checkIn, input.checkOut),
    guests: input.guests,
    // The room's price of this moment: a later change of the room's price leaves the booking's alone.
    price_per_night: room.price_per_night,
    price: computeStayPrice(room.price_per_night, countNights(input.checkIn, input.checkOut)),
  };
}

/** BKG-LC-002: a booking out of its states or inside the window before check-in is not changed: 409, nothing written. */
export function checkMayChange(deps: Deps, row: StoredBookingRow): void {
  const times = { status: row.status, checkIn: row.check_in, checkOut: row.check_out };
  if (!canChangeBooking(times, row, deps.clock))
    throw new Conflict(NOT_CHANGEABLE, RuleId.BkgLc002);
}

/** Who changes which booking to what; `status` is the state the change gives it, `hotelId` the hotel the room must belong to. */
export interface BookingChangeWrite {
  readonly deps: Deps;
  readonly actorId: string;
  readonly bookingId: string;
  readonly input: BookingChange;
  readonly status?: StoredBookingStatus;
  readonly hotelId?: string;
}

/**
 * Moves the booking to the room and stay of the request and stores its event. The booking's own row is
 * updated, so its former stay is no obstacle to the new one and is free for others from the commit
 * (BKG-INV-001, BKG-LC-002). A room of another hotel than `hotelId` is a 403 naming BKG-DESK-001.
 */
export async function applyBookingChange(
  trx: Transaction<Database>,
  write: BookingChangeWrite
): Promise<void> {
  const { deps, actorId, bookingId, input, status, hotelId } = write;
  const locked = await lockRoomOfRequest(trx, input.roomId);
  if (hotelId !== undefined && locked.hotel.id !== hotelId)
    throw new Forbidden(OTHER_HOTEL, RuleId.BkgDesk001);
  const values = checkStayOfRequest(deps, locked, input);
  await updateBookingRow(trx, bookingId, { ...values, ...(status ? { status } : {}) });
  await insertBookingEvent(trx, {
    type: BookingEventType.Changed,
    bookingId,
    hotelId: locked.hotel.id,
    stay: values.stay,
    actorId,
    at: deps.clock.now(),
  });
}

/** Who cancels which booking, read as it was locked. */
export interface BookingCancellation {
  readonly deps: Deps;
  readonly actorId: string;
  readonly booking: {
    readonly id: string;
    readonly hotel_id: string;
    readonly check_in: string;
    readonly check_out: string;
  };
}

/** Cancels the booking and stores its event; the record stays and its stay is free at once (BKG-LC-001). */
export async function applyBookingCancellation(
  trx: Transaction<Database>,
  cancellation: BookingCancellation
): Promise<void> {
  const { deps, actorId, booking } = cancellation;
  await updateBookingRow(trx, booking.id, { status: StoredBookingStatus.Cancelled });
  await insertBookingEvent(trx, {
    type: BookingEventType.Cancelled,
    bookingId: booking.id,
    hotelId: booking.hotel_id,
    stay: buildStayRange(booking.check_in, booking.check_out),
    actorId,
    at: deps.clock.now(),
  });
}

/** What a new booking is made of besides its stay: its state, whom it is for and who makes it. */
export type BookingParties = Omit<
  NewBooking,
  keyof ReturnType<typeof checkStayOfRequest> | 'created_at'
>;

/** A new booking: where, which stay, and for whom it is made. */
export interface NewBookingWrite {
  readonly deps: Deps;
  readonly locked: LockedRoom;
  readonly values: ReturnType<typeof checkStayOfRequest>;
  readonly parties: BookingParties;
}

/**
 * Writes the booking and its BookingCreated event (BKG-EVT-001) in the caller's transaction and returns
 * its id. The overlap is refused by the database itself, also between two requests at once (BKG-INV-001).
 */
export async function insertNewBooking(
  trx: Transaction<Database>,
  write: NewBookingWrite
): Promise<string> {
  const { deps, locked, values, parties } = write;
  const now = deps.clock.now();
  const bookingId = await insertBooking(trx, { ...values, ...parties, created_at: now });
  await insertBookingEvent(trx, {
    type: BookingEventType.Created,
    bookingId,
    hotelId: locked.hotel.id,
    stay: values.stay,
    actorId: parties.created_by,
    at: now,
  });
  return bookingId;
}
