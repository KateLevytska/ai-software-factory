// The booking lifecycle (BKG-LC-001/002) with its guarantees: no overlap under concurrency
// (BKG-INV-001, the exclusion constraint), the party within the room's capacity (BKG-INV-002), the
// stay inside the window (BKG-INV-003) in the hotel's zone (BKG-INV-004), ownership (BKG-AUTH-001),
// an event in the transaction of every change (BKG-EVT-001) and reviews (BKG-REV-001).
import type { Transaction } from 'kysely';
import { BookingEventType, BookingStatus, HOLDING_STATUSES } from '../../core/booking.ts';
import { countNights, toZonedInstant } from '../../core/dates.ts';
import type { Database } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { Conflict, FieldViolation, Forbidden, NotFound, RuleViolation } from '../../core/errors.ts';
import { buildFileUrl } from '../../core/file-url.ts';
import { NOT_FOUND_TEXTS } from '../../core/hotel.ts';
import { computeTotal, formatMoney } from '../../core/money.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import type { RoomOffer } from '../../core/room-offer.ts';
import { RuleId } from '../../core/rule-id.ts';
import type { Principal } from '../../core/security.ts';
import { checkStay } from '../../core/stay.ts';
import { runTransaction } from '../../core/transactions.ts';
import type { StayInput } from '../../core/validation.ts';
import { readPhone, savePhone } from '../account/service.ts';
import { listFreeRoomOffers, listHotelChoices } from '../catalog/service.ts';
import {
  findBooking,
  insertBooking,
  insertEvent,
  insertReview,
  listDeskBookings,
  listOwnerBookings,
  lockRoomForShare,
  updateBooking,
  type BookingRow,
  type BookingScope,
  type DeskFilters,
} from './repository.ts';
import type {
  Booking,
  BookingInput,
  BookingPage,
  BookingsQuery,
  HotelChoicesQuery,
  Review,
  ReviewInput,
  RoomChoicesQuery,
} from './schemas.ts';

const { currency } = PRODUCT_CONFIG.identity;
const { changeWindowHours } = PRODUCT_CONFIG.domain.stay;
const MS_PER_HOUR = 3_600_000;

/** Who acts: an owner on their own bookings, or staff within their hotels (BKG-AUTH-001). */
export interface BookingActor {
  readonly id: string;
  /** The hotels of a member of staff; absent for an owner. */
  readonly hotelIds?: readonly string[];
}

/** What the front desk decides on a booking (BKG-LC-001). */
export enum Decision {
  Confirm = 'CONFIRM',
  RequestCall = 'REQUEST_CALL',
  Reject = 'REJECT',
}

const DECISIONS: Readonly<
  Record<Decision, { from: readonly string[]; to: BookingStatus; event: BookingEventType }>
> = {
  [Decision.Confirm]: {
    from: [BookingStatus.Requested, BookingStatus.NeedsCall],
    to: BookingStatus.Confirmed,
    event: BookingEventType.Confirmed,
  },
  [Decision.RequestCall]: {
    from: [BookingStatus.Requested],
    to: BookingStatus.NeedsCall,
    event: BookingEventType.CallRequested,
  },
  [Decision.Reject]: {
    from: [BookingStatus.Requested, BookingStatus.NeedsCall],
    to: BookingStatus.Rejected,
    event: BookingEventType.Rejected,
  },
};

const TEXTS = {
  noBooking: 'There is no such booking.',
  overCapacity: (capacity: number) => `This room takes at most ${capacity} guests.`,
  needsPhone: 'Give a phone number so the hotel can reach you.',
  notChangeable: 'A booking in this state cannot be changed or cancelled.',
  tooLate: `A booking can be changed or cancelled until ${changeWindowHours} hours before check-in.`,
  otherHotel: 'The front desk books and changes only within its own hotels.',
  wrongState: 'This action is not allowed in the booking’s current state.',
  needsReason: 'Give the reason of the rejection.',
  notCompleted: 'A stay can be reviewed once it is completed.',
  emptyReview: 'Give a rating or a comment.',
} as const;

const scopeOf = (actor: BookingActor): BookingScope =>
  actor.hotelIds ? { hotelIds: actor.hotelIds } : { ownerId: actor.id };

/** Change and cancel are allowed in a holding state until the window before check-in (BKG-LC-002). */
export function isChangeable(booking: BookingRow, now: Date): boolean {
  const holding = HOLDING_STATUSES.some(status => status === booking.derived_status);
  const checkIn = toZonedInstant(booking.check_in, booking.check_in_time, booking.time_zone);
  return holding && now.getTime() < checkIn.getTime() - changeWindowHours * MS_PER_HOUR;
}

function checkChangeable(booking: BookingRow, now: Date): void {
  if (!HOLDING_STATUSES.some(status => status === booking.status))
    throw new Conflict(TEXTS.notChangeable, RuleId.BkgLc001);
  if (!isChangeable(booking, now)) throw new Conflict(TEXTS.tooLate, RuleId.BkgLc002);
}

/** The photo of a booking's card: its room's first, else its hotel's cover. */
const buildBookingPhotoUrl = (deps: Deps, booking: BookingRow): string | null =>
  booking.photo_key ? buildFileUrl(deps.config.publicUrl, booking.photo_key) : null;

function toBooking(deps: Deps, booking: BookingRow): Booking {
  const nights = countNights(booking.check_in, booking.check_out);
  const completed = booking.derived_status === BookingStatus.Completed;
  return {
    id: booking.id,
    hotelId: booking.hotel_id,
    hotelName: booking.hotel_name,
    city: booking.hotel_city,
    country: booking.hotel_country,
    roomId: booking.room_id,
    roomName: booking.room_name,
    roomCategory: booking.room_category,
    photoUrl: buildBookingPhotoUrl(deps, booking),
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    nights,
    guests: booking.guests,
    status: booking.derived_status,
    reason: booking.reason,
    decidedAt: booking.decided_at?.toISOString() ?? null,
    createdAt: booking.created_at.toISOString(),
    pricePerNight: formatMoney(booking.price_per_night),
    totalPrice: computeTotal(booking.price_per_night, nights),
    currency,
    canChange: isChangeable(booking, deps.clock.getNow()),
    hasReview: booking.has_review,
    canReview: completed && !booking.has_review,
  };
}

/** A booking the actor may see; another's is not found (BKG-AUTH-001). */
export async function readBookingRecord(
  deps: Deps,
  actor: BookingActor,
  id: string
): Promise<BookingRow> {
  const booking = await findBooking(deps.db, {
    id,
    scope: scopeOf(actor),
    now: deps.clock.getNow(),
  });
  if (!booking) throw new NotFound(TEXTS.noBooking, RuleId.BkgAuth001);
  return booking;
}

async function lockBooking(
  deps: Deps,
  trx: Transaction<Database>,
  target: { actor: BookingActor; id: string }
): Promise<BookingRow> {
  const booking = await findBooking(trx, {
    id: target.id,
    scope: scopeOf(target.actor),
    now: deps.clock.getNow(),
    forUpdate: true,
  });
  if (!booking) throw new NotFound(TEXTS.noBooking, RuleId.BkgAuth001);
  return booking;
}

/** The room of a booking, locked against a capacity change, its party and stay checked. */
async function takeRoom(
  deps: Deps,
  trx: Transaction<Database>,
  request: { input: StayInput; hotelIds?: readonly string[] }
) {
  const { input, hotelIds } = request;
  const room = await lockRoomForShare(trx, input.roomId);
  if (!room) throw new NotFound(NOT_FOUND_TEXTS.room, RuleId.BkgRes001);
  if (hotelIds && !hotelIds.includes(room.hotel_id))
    throw new Forbidden(TEXTS.otherHotel, RuleId.BkgDesk001);
  checkStay(input, deps.clock.getToday(room.time_zone));
  if (input.guests > room.capacity)
    throw new RuleViolation(TEXTS.overCapacity(room.capacity), RuleId.BkgInv002);
  return room;
}

export interface NewBooking {
  readonly actor: BookingActor;
  readonly input: StayInput;
  readonly status: BookingStatus;
  /** Exactly one of an owner or a visitor (BKG-DESK-001). */
  readonly ownerId?: string;
  readonly visitor?: { firstName: string; lastName: string; phone: string };
}

/** Books a room: one booking, its event, in one transaction (BKG-INV-001…004, BKG-EVT-001). */
export async function createBooking(deps: Deps, booking: NewBooking): Promise<string> {
  return runTransaction(deps.db, async trx => {
    const room = await takeRoom(deps, trx, {
      input: booking.input,
      hotelIds: booking.actor.hotelIds,
    });
    const now = deps.clock.getNow();
    const id = await insertBooking(trx, {
      hotel_id: room.hotel_id,
      room_id: room.id,
      owner_id: booking.ownerId ?? null,
      visitor_first_name: booking.visitor?.firstName ?? null,
      visitor_last_name: booking.visitor?.lastName ?? null,
      visitor_phone: booking.visitor?.phone ?? null,
      created_by: booking.actor.id,
      check_in: booking.input.checkIn,
      check_out: booking.input.checkOut,
      guests: booking.input.guests,
      status: booking.status,
      price_per_night: room.price_per_night,
      created_at: now,
      updated_at: now,
    });
    const event = { type: BookingEventType.Created, bookingId: id, actorId: booking.actor.id };
    await insertEvent(trx, { ...event, reason: null, at: now });
    return id;
  });
}

/** A customer books a free room; it waits for the hotel (BKG-LC-001: `REQUESTED`). */
export async function bookRoom(
  deps: Deps,
  principal: Principal,
  input: BookingInput
): Promise<Booking> {
  const { phone, ...stay } = input;
  if (!phone && !(await readPhone(deps, principal.id)))
    throw new FieldViolation('phone', TEXTS.needsPhone);
  if (phone) await savePhone(deps, principal.id, phone);
  const id = await createBooking(deps, {
    actor: { id: principal.id },
    input: stay,
    status: BookingStatus.Requested,
    ownerId: principal.id,
  });
  return toBooking(deps, await readBookingRecord(deps, { id: principal.id }, id));
}

/**
 * Changes a booking like a new one, its own nights free: the owner's change waits for the hotel
 * again, the front desk's keeps the state and the hotel (BKG-LC-001, BKG-LC-002, BKG-DESK-001).
 */
export async function changeBooking(
  deps: Deps,
  change: { actor: BookingActor; id: string; input: StayInput }
): Promise<void> {
  await runTransaction(deps.db, async trx => {
    const booking = await lockBooking(deps, trx, change);
    checkChangeable(booking, deps.clock.getNow());
    const staff = Boolean(change.actor.hotelIds);
    const room = await takeRoom(deps, trx, {
      input: change.input,
      hotelIds: staff ? [booking.hotel_id] : undefined,
    });
    const now = deps.clock.getNow();
    await updateBooking(trx, booking.id, {
      hotel_id: room.hotel_id,
      room_id: room.id,
      check_in: change.input.checkIn,
      check_out: change.input.checkOut,
      guests: change.input.guests,
      price_per_night: room.price_per_night,
      updated_at: now,
      ...(staff ? {} : { status: BookingStatus.Requested, decided_at: null }),
    });
    const event = {
      type: BookingEventType.Changed,
      bookingId: booking.id,
      actorId: change.actor.id,
    };
    await insertEvent(trx, { ...event, reason: null, at: now });
  });
}

/** Cancels a booking: the record stays, the nights are free again (BKG-LC-001, BKG-LC-002). */
export async function cancelBooking(
  deps: Deps,
  target: { actor: BookingActor; id: string }
): Promise<void> {
  await runTransaction(deps.db, async trx => {
    const booking = await lockBooking(deps, trx, target);
    checkChangeable(booking, deps.clock.getNow());
    const now = deps.clock.getNow();
    await updateBooking(trx, booking.id, { status: BookingStatus.Cancelled, updated_at: now });
    const event = {
      type: BookingEventType.Cancelled,
      bookingId: booking.id,
      actorId: target.actor.id,
    };
    await insertEvent(trx, { ...event, reason: null, at: now });
  });
}

/** The front desk confirms, asks to call or rejects with a reason (BKG-LC-001, BKG-DESK-001). */
export async function decideBooking(
  deps: Deps,
  request: { actor: BookingActor; id: string; decision: Decision; reason?: string }
): Promise<void> {
  const rule = DECISIONS[request.decision];
  const reason = request.reason?.trim() ?? '';
  if (request.decision === Decision.Reject && !reason)
    throw new FieldViolation('reason', TEXTS.needsReason, RuleId.BkgLc001);
  await runTransaction(deps.db, async trx => {
    const booking = await lockBooking(deps, trx, request);
    if (!rule.from.includes(booking.status)) throw new Conflict(TEXTS.wrongState, RuleId.BkgLc001);
    const now = deps.clock.getNow();
    const kept = request.decision === Decision.Reject ? reason : null;
    await updateBooking(trx, booking.id, {
      status: rule.to,
      reason: kept,
      decided_at: now,
      updated_at: now,
    });
    await insertEvent(trx, {
      type: rule.event,
      bookingId: booking.id,
      actorId: request.actor.id,
      reason: kept,
      at: now,
    });
  });
}

export async function listMyBookings(
  deps: Deps,
  principal: Principal,
  query: BookingsQuery
): Promise<BookingPage> {
  const { rows, total } = await listOwnerBookings(deps.db, {
    ownerId: principal.id,
    tab: query.tab,
    page: query.page,
    size: query.size,
    now: deps.clock.getNow(),
  });
  return {
    items: rows.map(row => toBooking(deps, row)),
    total,
    page: query.page,
    size: query.size,
  };
}

export async function readMyBooking(
  deps: Deps,
  principal: Principal,
  id: string
): Promise<Booking> {
  return toBooking(deps, await readBookingRecord(deps, { id: principal.id }, id));
}

/** One review of a completed stay by its owner, never changed (BKG-REV-001). */
export async function reviewBooking(
  deps: Deps,
  review: { principal: Principal; id: string; input: ReviewInput }
): Promise<Review> {
  const comment = review.input.comment?.trim() || null;
  const rating = review.input.rating ?? null;
  if (rating === null && comment === null)
    throw new FieldViolation('rating', TEXTS.emptyReview, RuleId.BkgRev001);
  const booking = await readBookingRecord(deps, { id: review.principal.id }, review.id);
  if (booking.derived_status !== BookingStatus.Completed)
    throw new Conflict(TEXTS.notCompleted, RuleId.BkgRev001);
  const row = await runTransaction(deps.db, trx =>
    insertReview(trx, {
      booking_id: booking.id,
      hotel_id: booking.hotel_id,
      author_id: review.principal.id,
      rating,
      comment,
      created_at: deps.clock.getNow(),
    })
  );
  return {
    id: row.id,
    bookingId: row.booking_id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at.toISOString(),
  };
}

/** The hotels a change of the booking may move it to (BKG-LC-002: hotel step of the form). */
export async function listChangeHotels(
  deps: Deps,
  request: { principal: Principal; id: string; query: HotelChoicesQuery }
): Promise<{ id: string; name: string; city: string }[]> {
  const booking = await readBookingRecord(deps, { id: request.principal.id }, request.id);
  const { city, checkIn, checkOut, guests } = request.query;
  return listHotelChoices(deps, {
    city,
    stay: { checkIn, checkOut },
    guests,
    excludeBookingId: booking.id,
  });
}

/** The rooms a change of the booking may take, its own nights free (BKG-LC-002: room step). */
export async function listChangeRooms(
  deps: Deps,
  request: { actor: BookingActor; id: string; query: RoomChoicesQuery }
): Promise<RoomOffer[]> {
  const booking = await readBookingRecord(deps, request.actor, request.id);
  const { hotelId, checkIn, checkOut, guests } = request.query;
  if (request.actor.hotelIds && hotelId !== booking.hotel_id)
    throw new Forbidden(TEXTS.otherHotel, RuleId.BkgDesk001);
  return listFreeRoomOffers(deps, {
    hotelId,
    stay: { checkIn, checkOut },
    guests,
    excludeBookingId: booking.id,
  });
}

/** The front desk's list (BKG-DESK-001). */
export async function listStaffBookings(
  deps: Deps,
  filters: Omit<DeskFilters, 'now'>
): Promise<{ rows: BookingRow[]; total: number }> {
  return listDeskBookings(deps.db, { ...filters, now: deps.clock.getNow() });
}

export type { BookingRow };
