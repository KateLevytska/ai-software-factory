// UC-7 … UC-10: the customer books a room, reads, changes and cancels their own booking. The booking,
// the phone of the account and the event of BKG-EVT-001 are written in one transaction: all or none.
import type { Transaction } from 'kysely';
import {
  applyBookingCancellation,
  applyBookingChange,
  checkMayChange,
  checkStayOfRequest,
  insertNewBooking,
  lockRoomOfRequest,
} from '../../core/booking-writes.ts';
import {
  canChangeBooking,
  deriveBookingStatus,
  type BookingTimes,
} from '../../core/booking-state.ts';
import { NO_SUCH_BOOKING } from '../../core/booking-rows.ts';
import { describeBookingFields, type BookingChange } from '../../core/booking-schema.ts';
import { DerivedBookingStatus, StoredBookingStatus, type Database } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation, Conflict, NotFound } from '../../core/errors.ts';
import { isUuid } from '../../core/ids.ts';
import type { HotelOption, RoomOffer } from '../../core/offer-schema.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import { RuleId } from '../../core/rule-id.ts';
import { mapCoverPhotoIds } from '../../core/photo-places.ts';
import type { Principal } from '../../core/security.ts';
import { runTransaction } from '../../core/transactions.ts';
import { listHotelOptions, searchFreeRooms } from '../hotels/service.ts';
import { describePhoto } from '../photos/service.ts';
import {
  countOwnedBookingRows,
  findOwnedBookingRow,
  insertReviewRow,
  listOwnedBookingRows,
  lockOwnedBookingRow,
  lockPhoneOfAccount,
  setPhoneOfAccount,
  type BookingRow,
} from './repository.ts';
import type {
  Booking,
  BookingCreate,
  BookingListQuery,
  BookingPage,
  HotelsForChangeQuery,
  Review,
  ReviewCreate,
  RoomsForChangeQuery,
} from './schemas.ts';

const REVIEW_EMPTY = 'Give stars, a comment or both.';
const REVIEW_NOT_COMPLETED = 'Only a completed stay can be reviewed.';
const PHONE_NEEDED = 'Give a phone number: the hotel may need to call you about the booking.';

/** What one booking of the customer is made of: the request and who sends it. */
interface BookingRequest {
  readonly deps: Deps;
  readonly principal: Principal;
  readonly input: BookingCreate;
}

/**
 * The phone the booking is made with: the account's own, or the request's — saved in the account in
 * this transaction. Without either it is a 422 at `phone`. A phone of the request is ignored when the
 * account has one.
 */
async function resolvePhone(trx: Transaction<Database>, request: BookingRequest): Promise<void> {
  const { principal, input } = request;
  const accountPhone = await lockPhoneOfAccount(trx, principal.id);
  if (accountPhone !== null) return;
  if (input.phone === undefined) throw buildFieldViolation('phone', PHONE_NEEDED);
  await setPhoneOfAccount(trx, principal.id, input.phone);
}

/** Writes the booking of the customer and its event, and returns its id (BKG-INV-001, BKG-EVT-001). */
async function writeBooking(trx: Transaction<Database>, request: BookingRequest): Promise<string> {
  const { deps, principal, input } = request;
  await resolvePhone(trx, request);
  const locked = await lockRoomOfRequest(trx, input.roomId);
  const values = checkStayOfRequest(deps, locked, input);
  return insertNewBooking(trx, {
    deps,
    locked,
    values,
    parties: {
      status: StoredBookingStatus.Requested,
      owner_id: principal.id,
      created_by: principal.id,
    },
  });
}

/** The contract's Booking of a stored row, its state and what may still be done with it read for the clock. */
function describeBooking(deps: Deps, row: BookingRow, coverId: string | undefined): Booking {
  const times = readTimes(row);
  const status = deriveBookingStatus(times, row, deps.clock);
  const mayChange = canChangeBooking(times, row, deps.clock);
  return {
    ...describeBookingFields(row, { status, photo: coverId ? describePhoto(coverId) : undefined }),
    hasReview: row.has_review,
    canChange: mayChange,
    canCancel: mayChange,
    canReview: status === DerivedBookingStatus.Completed && !row.has_review,
  };
}

/** The contract's Bookings of stored rows, the covers of their hotels read once for all of them. */
async function describeBookings(deps: Deps, rows: readonly BookingRow[]): Promise<Booking[]> {
  const covers = await mapCoverPhotoIds(
    deps.db,
    rows.map(row => row.hotel_id)
  );
  return rows.map(row => describeBooking(deps, row, covers.get(row.hotel_id)));
}

/**
 * UC-8: one page of the customer's own bookings of a tab, each in the state the hotel's clock gives it.
 * Nothing is written: CONFIRMED becomes IN_PROGRESS or COMPLETED only in the answer (BKG-LC-001).
 */
export async function listBookings(
  deps: Deps,
  principal: Principal,
  query: BookingListQuery
): Promise<BookingPage> {
  const tabQuery = { ownerId: principal.id, tab: query.tab, now: deps.clock.now() };
  const page = await loadPage(readPageRequest(query), {
    list: window => listOwnedBookingRows(deps.db, tabQuery, window),
    count: () => countOwnedBookingRows(deps.db, tabQuery),
  });
  return { ...page, items: await describeBookings(deps, page.items) };
}

/** One of the customer's own bookings; another customer's, a missing one and a malformed id are the same 404 (BKG-AUTH-001). */
export async function getBooking(
  deps: Deps,
  principal: Principal,
  bookingId: string
): Promise<Booking> {
  const row = await readOwnedRow(deps, principal, bookingId);
  const covers = await mapCoverPhotoIds(deps.db, [row.hotel_id]);
  return describeBooking(deps, row, covers.get(row.hotel_id));
}

/** UC-7: a REQUESTED booking of the room for the stay; it waits for the hotel's answer (BKG-LC-001). */
export async function createBooking(
  deps: Deps,
  principal: Principal,
  input: BookingCreate
): Promise<Booking> {
  const bookingId = await runTransaction(deps.db, trx =>
    writeBooking(trx, { deps, principal, input })
  );
  return getBooking(deps, principal, bookingId);
}

/** UC-11: the customer's one review of a COMPLETED booking, published at once (BKG-REV-001). */
export async function reviewStay(
  deps: Deps,
  principal: Principal,
  request: { readonly bookingId: string; readonly input: ReviewCreate }
): Promise<Review> {
  const { bookingId, input } = request;
  if (input.rating === undefined && input.comment === undefined) {
    throw buildFieldViolation('rating', REVIEW_EMPTY, RuleId.BkgRev001);
  }
  const row = await readOwnedRow(deps, principal, bookingId);
  if (deriveBookingStatus(readTimes(row), row, deps.clock) !== DerivedBookingStatus.Completed) {
    throw new Conflict(REVIEW_NOT_COMPLETED, RuleId.BkgRev001);
  }
  // A second review, also one racing this one, is refused by `uq_reviews_booking` (BKG-REV-001).
  const review = await runTransaction(deps.db, trx =>
    insertReviewRow(trx, {
      bookingId,
      rating: input.rating ?? null,
      comment: input.comment?.trim() ?? null,
      createdAt: deps.clock.now(),
    })
  );
  return {
    id: review.id,
    bookingId: review.booking_id,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.created_at.toISOString(),
  };
}

/** The customer's own booking row; another customer's, a missing one and a malformed id are the same 404 (BKG-AUTH-001). */
async function readOwnedRow(
  deps: Deps,
  principal: Principal,
  bookingId: string
): Promise<BookingRow> {
  const row = isUuid(bookingId)
    ? await findOwnedBookingRow(deps.db, { bookingId, ownerId: principal.id })
    : undefined;
  if (!row) throw new NotFound(NO_SUCH_BOOKING);
  return row;
}

/** What of a stored booking its state at this moment depends on. */
const readTimes = (row: BookingRow): BookingTimes => ({
  status: row.status,
  checkIn: row.check_in,
  checkOut: row.check_out,
});

/** What one use case on a booking of the customer is made of: who asks for which booking. */
export interface BookingScope {
  readonly deps: Deps;
  readonly principal: Principal;
  readonly bookingId: string;
}

/** The customer's booking, locked; another customer's, a missing one and a malformed id are the same 404 (BKG-AUTH-001). */
async function lockOwnedBooking(
  trx: Transaction<Database>,
  scope: BookingScope
): Promise<BookingRow> {
  const row = isUuid(scope.bookingId)
    ? await lockOwnedBookingRow(trx, { bookingId: scope.bookingId, ownerId: scope.principal.id })
    : undefined;
  if (!row) throw new NotFound(NO_SUCH_BOOKING);
  return row;
}

/**
 * Changes the booking and writes its event in one transaction. The booking is locked first, then the
 * room (BKG-INV-001, BKG-LC-002). The owner's change is REQUESTED again (BKG-LC-001).
 */
async function writeChange(
  trx: Transaction<Database>,
  scope: BookingScope,
  input: BookingChange
): Promise<void> {
  const { deps, principal, bookingId } = scope;
  const row = await lockOwnedBooking(trx, scope);
  checkMayChange(deps, row);
  await applyBookingChange(trx, {
    deps,
    actorId: principal.id,
    bookingId,
    input,
    status: StoredBookingStatus.Requested,
  });
}

/** UC-9: the booking moves to the room and stay of the request and waits for the hotel again (BKG-LC-001, BKG-LC-002). */
export async function changeBooking(scope: BookingScope, input: BookingChange): Promise<Booking> {
  await runTransaction(scope.deps.db, trx => writeChange(trx, scope, input));
  return getBooking(scope.deps, scope.principal, scope.bookingId);
}

/** Cancels the booking and writes its event in one transaction; the record stays and its stay is free at once (BKG-LC-001). */
async function writeCancellation(trx: Transaction<Database>, scope: BookingScope): Promise<void> {
  const { deps, principal } = scope;
  const row = await lockOwnedBooking(trx, scope);
  checkMayChange(deps, row);
  await applyBookingCancellation(trx, { deps, actorId: principal.id, booking: row });
}

/** UC-10: the customer cancels the booking until the change window closes. */
export async function cancelBooking(scope: BookingScope): Promise<Booking> {
  await runTransaction(scope.deps.db, trx => writeCancellation(trx, scope));
  return getBooking(scope.deps, scope.principal, scope.bookingId);
}

/** Reads the customer's own booking so that only its owner learns what is free for it (BKG-AUTH-001); nothing is written. */
async function checkOwnsBooking(scope: BookingScope): Promise<void> {
  await getBooking(scope.deps, scope.principal, scope.bookingId);
}

/** UC-9: the hotels of a city with a room free for the stay, the booking's own stay left out. */
export async function listHotelsForChange(
  scope: BookingScope,
  query: HotelsForChangeQuery
): Promise<Page<HotelOption>> {
  await checkOwnsBooking(scope);
  return listHotelOptions(scope.deps, query, scope.bookingId);
}

/** UC-9: the rooms of a hotel free for the stay, the booking's own stay left out. */
export async function listRoomsForChange(
  scope: BookingScope,
  query: RoomsForChangeQuery
): Promise<Page<RoomOffer>> {
  await checkOwnsBooking(scope);
  return searchFreeRooms(scope.deps, query.hotelId, { ...query, exceptBookingId: scope.bookingId });
}
