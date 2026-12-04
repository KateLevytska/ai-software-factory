// UC-15: the receptionist reads the bookings of their own hotels and the hotels with their rooms.
// Every query is bounded by the hotels the receptionist serves (BKG-AUTH-001); nothing is written, and
// a booking's state is read for the hotel's clock (BKG-LC-001).
import type { Transaction } from 'kysely';
import { insertBookingEvent } from '../../core/booking-events.ts';
import {
  applyBookingCancellation,
  applyBookingChange,
  checkMayChange,
  checkStayOfRequest,
  insertNewBooking,
  lockRoomOfRequest,
  type BookingParties,
} from '../../core/booking-writes.ts';
import { describeBookingFields, type BookingChange } from '../../core/booking-schema.ts';
import {
  canChangeBooking,
  deriveBookingStatus,
  type BookingTimes,
} from '../../core/booking-state.ts';
import { BookingEventType, StoredBookingStatus, type Database } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation, Conflict, Forbidden, NotFound } from '../../core/errors.ts';
import { NO_SUCH_BOOKING } from '../../core/booking-rows.ts';
import { buildStayRange } from '../../core/stay.ts';
import { NO_SUCH_HOTEL } from '../../core/hotel-rows.ts';
import { isUuid } from '../../core/ids.ts';
import { NO_SUCH_ROOM } from '../../core/room-rows.ts';
import type { RoomOffer } from '../../core/offer-schema.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import { mapCoverPhotoIds } from '../../core/photo-places.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { runTransaction } from '../../core/transactions.ts';
import { RuleId } from '../../core/rule-id.ts';
import type { Principal } from '../../core/security.ts';
import { searchFreeRooms } from '../hotels/service.ts';
import { describePhoto } from '../photos/service.ts';
import {
  countDeskRows,
  findCustomerId,
  findDeskRow,
  isHotelServed,
  isRoomServed,
  listDeskRows,
  listServedHotelRows,
  lockDeskRow,
  updateAnswerRow,
  type DeskFilter,
  type DeskRow,
} from './repository.ts';
import {
  DeskAction,
  GuestKind,
  type DeskBooking,
  type DeskBookingCreate,
  type DeskBookingPage,
  type DeskBookingQuery,
  type DeskHotelList,
  type DeskRoomsQuery,
} from './schemas.ts';

const PERIOD_INCOMPLETE = 'Give both dates of the period, or neither.';
const PERIOD_REVERSED = 'The period cannot end before it starts.';
const GUEST_UNCLEAR =
  'Give the e-mail of a customer or the name and phone of a visitor, not both and not neither.';
const NO_SUCH_CUSTOMER = 'There is no customer with this e-mail.';
const ROOM_NOT_THEIRS = 'The room is not in a hotel you serve.';

/** What the desk offers by the stored state: always, and while the booking may still be changed (BKG-LC-002). */
const ACTIONS: Record<
  StoredBookingStatus,
  { readonly always: readonly DeskAction[]; readonly whileChangeable: readonly DeskAction[] }
> = {
  [StoredBookingStatus.Requested]: {
    always: [DeskAction.Confirm, DeskAction.RequestCall, DeskAction.Reject],
    whileChangeable: [],
  },
  [StoredBookingStatus.NeedsCall]: {
    always: [DeskAction.Confirm, DeskAction.Reject],
    whileChangeable: [DeskAction.Change, DeskAction.Cancel],
  },
  [StoredBookingStatus.Confirmed]: {
    always: [],
    whileChangeable: [DeskAction.Change, DeskAction.Cancel],
  },
  [StoredBookingStatus.Rejected]: { always: [], whileChangeable: [] },
  [StoredBookingStatus.Cancelled]: { always: [], whileChangeable: [] },
};

/** What the desk offers on the booking at this moment (BKG-LC-001, BKG-LC-002). */
function listDeskActions(deps: Deps, row: DeskRow): DeskAction[] {
  const rule = ACTIONS[row.status];
  return canChangeBooking(readTimes(row), row, deps.clock)
    ? [...rule.always, ...rule.whileChangeable]
    : [...rule.always];
}

/** What of a stored booking its state at this moment depends on. */
const readTimes = (row: DeskRow): BookingTimes => ({
  status: row.status,
  checkIn: row.check_in,
  checkOut: row.check_out,
});

/** Whom the booking is for: the customer of an account, or the visitor whose name and phone it carries. */
function describeGuest(row: DeskRow): DeskBooking['guest'] {
  if (row.owner_id !== null) {
    return {
      kind: GuestKind.Customer,
      firstName: row.owner_first_name ?? '',
      lastName: row.owner_last_name ?? '',
      phone: row.owner_phone,
    };
  }
  return {
    kind: GuestKind.Visitor,
    firstName: row.visitor_first_name ?? '',
    lastName: row.visitor_last_name ?? '',
    phone: row.visitor_phone,
  };
}

/** The contract's DeskBooking of a stored row, its state and actions read for the clock. */
function describeDeskBooking(deps: Deps, row: DeskRow, coverId: string | undefined): DeskBooking {
  return {
    ...describeBookingFields(row, {
      status: deriveBookingStatus(readTimes(row), row, deps.clock),
      photo: coverId ? describePhoto(coverId) : undefined,
    }),
    guest: describeGuest(row),
    actions: listDeskActions(deps, row),
  };
}

/** The hotels the receptionist serves now, by name, each with its rooms. */
export async function listDeskHotels(deps: Deps, principal: Principal): Promise<DeskHotelList> {
  const hotels = await listServedHotelRows(deps.db, principal.id);
  return {
    items: hotels.map(hotel => ({
      id: hotel.id,
      name: hotel.name,
      timeZone: hotel.time_zone,
      rooms: hotel.rooms.map(room => ({ ...room })),
    })),
  };
}

/** `from` and `to` come together and are in order; each failure names its field (422). */
function readPeriod(query: DeskBookingQuery): DeskFilter['period'] {
  const { from, to } = query;
  if (from === undefined && to === undefined) return undefined;
  if (from === undefined) throw buildFieldViolation('from', PERIOD_INCOMPLETE, RuleId.BkgDesk001);
  if (to === undefined) throw buildFieldViolation('to', PERIOD_INCOMPLETE, RuleId.BkgDesk001);
  if (to < from) throw buildFieldViolation('to', PERIOD_REVERSED, RuleId.BkgDesk001);
  return { from, to };
}

/** A hotel or a room of the query that is not one of the receptionist's is a 404, as is one that is no id (BKG-AUTH-001). */
async function checkFiltersAreTheirs(
  deps: Deps,
  receptionistId: string,
  query: DeskBookingQuery
): Promise<void> {
  const { hotelId, roomId } = query;
  if (hotelId !== undefined) {
    const served = isUuid(hotelId) && (await isHotelServed(deps.db, { receptionistId, hotelId }));
    if (!served) throw new NotFound(NO_SUCH_HOTEL);
  }
  if (roomId !== undefined) {
    const served = isUuid(roomId) && (await isRoomServed(deps.db, { receptionistId, roomId }));
    if (!served) throw new NotFound(NO_SUCH_ROOM);
  }
}

/** The bookings of the covers' hotels described together: each hotel's cover is read once. */
async function describeDeskBookings(deps: Deps, rows: readonly DeskRow[]): Promise<DeskBooking[]> {
  const covers = await mapCoverPhotoIds(
    deps.db,
    rows.map(row => row.hotel_id)
  );
  return rows.map(row => describeDeskBooking(deps, row, covers.get(row.hotel_id)));
}

/** UC-15: one page of the bookings of the receptionist's hotels, narrowed by the query; a read never writes (BKG-LC-001). */
export async function listDeskBookings(
  deps: Deps,
  principal: Principal,
  query: DeskBookingQuery
): Promise<DeskBookingPage> {
  const period = readPeriod(query);
  await checkFiltersAreTheirs(deps, principal.id, query);
  const filter: DeskFilter = {
    receptionistId: principal.id,
    now: deps.clock.now(),
    ...(period ? { period } : {}),
    ...(query.hotelId !== undefined ? { hotelId: query.hotelId } : {}),
    ...(query.roomId !== undefined ? { roomId: query.roomId } : {}),
    statuses: query.status ?? [],
    ...(query.guest !== undefined ? { guest: query.guest.trim() } : {}),
  };
  const page = await loadPage(
    readPageRequest({ page: query.page, size: query.size ?? PRODUCT_CONFIG.domain.pages.desk }),
    {
      list: window => listDeskRows(deps.db, filter, window),
      count: () => countDeskRows(deps.db, filter),
    }
  );
  return { ...page, items: await describeDeskBookings(deps, page.items) };
}

/** One booking of the receptionist's hotels; another hotel's, a missing one and a malformed id are the same 404. */
async function readDeskRow(deps: Deps, principal: Principal, bookingId: string): Promise<DeskRow> {
  const row = isUuid(bookingId)
    ? await findDeskRow(deps.db, { receptionistId: principal.id, bookingId })
    : undefined;
  if (!row) throw new NotFound(NO_SUCH_BOOKING);
  return row;
}

/** One booking of the receptionist's hotels, described for the clock of the answer. */
export async function getDeskBooking(
  deps: Deps,
  principal: Principal,
  bookingId: string
): Promise<DeskBooking> {
  const row = await readDeskRow(deps, principal, bookingId);
  const covers = await mapCoverPhotoIds(deps.db, [row.hotel_id]);
  return describeDeskBooking(deps, row, covers.get(row.hotel_id));
}

/** Whom a new booking is for: exactly one of a customer's e-mail and a visitor (BKG-DESK-001); 422 otherwise. */
function checkOneGuest(input: DeskBookingCreate): void {
  if ((input.email === undefined) === (input.visitor === undefined)) {
    throw buildFieldViolation('email', GUEST_UNCLEAR, RuleId.BkgDesk001);
  }
}

/** The columns that say whom the booking is for: the customer's account, or the visitor's name and phone. */
async function resolveGuest(
  trx: Transaction<Database>,
  input: DeskBookingCreate
): Promise<
  Pick<BookingParties, 'owner_id' | 'visitor_first_name' | 'visitor_last_name' | 'visitor_phone'>
> {
  const { email, visitor } = input;
  if (visitor) {
    return {
      owner_id: null,
      visitor_first_name: visitor.firstName,
      visitor_last_name: visitor.lastName,
      visitor_phone: visitor.phone,
    };
  }
  const customerId = await findCustomerId(trx, email ?? '');
  if (customerId === undefined)
    throw buildFieldViolation('email', NO_SUCH_CUSTOMER, RuleId.BkgDesk001);
  return {
    owner_id: customerId,
    visitor_first_name: null,
    visitor_last_name: null,
    visitor_phone: null,
  };
}

/**
 * Writes the CONFIRMED booking and its event in one transaction (BKG-EVT-001); the room's hotel must be
 * one the receptionist serves (403). The overlap is refused by the database (BKG-INV-001).
 */
async function writeDeskBooking(
  trx: Transaction<Database>,
  request: { readonly deps: Deps; readonly principal: Principal; readonly input: DeskBookingCreate }
): Promise<string> {
  const { deps, principal, input } = request;
  const locked = await lockRoomOfRequest(trx, input.roomId);
  const served = await isHotelServed(trx, {
    receptionistId: principal.id,
    hotelId: locked.hotel.id,
  });
  if (!served) throw new Forbidden(ROOM_NOT_THEIRS, RuleId.BkgDesk001);
  const values = checkStayOfRequest(deps, locked, input);
  const guest = await resolveGuest(trx, input);
  return insertNewBooking(trx, {
    deps,
    locked,
    values,
    parties: { ...guest, status: StoredBookingStatus.Confirmed, created_by: principal.id },
  });
}

/** UC-18: the receptionist books a room of their hotel for a customer or a visitor; it starts CONFIRMED (BKG-LC-001). */
export async function createDeskBooking(
  deps: Deps,
  principal: Principal,
  input: DeskBookingCreate
): Promise<DeskBooking> {
  checkOneGuest(input);
  const bookingId = await runTransaction(deps.db, trx =>
    writeDeskBooking(trx, { deps, principal, input })
  );
  return getDeskBooking(deps, principal, bookingId);
}

/** The answers the desk gives: the state each may be given to, the state it makes and the event it stores (BKG-LC-001, BKG-EVT-001). */
export enum DeskAnswer {
  Confirm = 'confirm',
  RequestCall = 'request-call',
  Reject = 'reject',
}

const ANSWERS: Record<
  DeskAnswer,
  {
    readonly from: readonly StoredBookingStatus[];
    readonly to: StoredBookingStatus;
    readonly event: BookingEventType;
  }
> = {
  [DeskAnswer.Confirm]: {
    from: [StoredBookingStatus.Requested, StoredBookingStatus.NeedsCall],
    to: StoredBookingStatus.Confirmed,
    event: BookingEventType.Confirmed,
  },
  [DeskAnswer.RequestCall]: {
    from: [StoredBookingStatus.Requested],
    to: StoredBookingStatus.NeedsCall,
    event: BookingEventType.CallRequested,
  },
  [DeskAnswer.Reject]: {
    from: [StoredBookingStatus.Requested, StoredBookingStatus.NeedsCall],
    to: StoredBookingStatus.Rejected,
    event: BookingEventType.Rejected,
  },
};

/** Who asks for which booking of the path. */
export interface DeskScope {
  readonly deps: Deps;
  readonly principal: Principal;
  readonly bookingId: string;
}

/** Who gives which answer to which booking; a rejection carries its reason. */
export interface AnswerScope extends DeskScope {
  readonly answer: DeskAnswer;
  readonly reason?: string;
}

/** The booking of the receptionist's hotels, locked; another hotel's, a missing one and a malformed id are the same 404 (BKG-AUTH-001). */
async function lockDeskBooking(trx: Transaction<Database>, scope: DeskScope): Promise<DeskRow> {
  const row = isUuid(scope.bookingId)
    ? await lockDeskRow(trx, { receptionistId: scope.principal.id, bookingId: scope.bookingId })
    : undefined;
  if (!row) throw new NotFound(NO_SUCH_BOOKING);
  return row;
}

/** Writes the answer and its event in one transaction; a booking out of the states the answer needs is a 409 and nothing is written (BKG-LC-001). */
async function writeAnswer(trx: Transaction<Database>, scope: AnswerScope): Promise<void> {
  const { deps, principal, bookingId, answer, reason } = scope;
  const row = await lockDeskBooking(trx, scope);
  const rule = ANSWERS[answer];
  if (!rule.from.includes(row.status))
    throw new Conflict(
      `A booking that is ${row.status} cannot be answered with ${answer}.`,
      RuleId.BkgLc001
    );
  await updateAnswerRow(trx, bookingId, {
    status: rule.to,
    ...(reason !== undefined ? { rejection_reason: reason.trim() } : {}),
  });
  await insertBookingEvent(trx, {
    type: rule.event,
    bookingId,
    hotelId: row.hotel_id,
    stay: buildStayRange(row.check_in, row.check_out),
    actorId: principal.id,
    ...(reason !== undefined ? { reason: reason.trim() } : {}),
    at: deps.clock.now(),
  });
}

/** UC-16: the receptionist answers a booking of their hotels; the booking is read again for the answer (BKG-DESK-001). */
export async function answerBooking(scope: AnswerScope): Promise<DeskBooking> {
  await runTransaction(scope.deps.db, trx => writeAnswer(trx, scope));
  return getDeskBooking(scope.deps, scope.principal, scope.bookingId);
}

const REQUESTED_NOT_CHANGED =
  'A booking that waits for the hotel is answered first: confirm it, then change it.';

/**
 * Changes the booking and writes its event in one transaction. The booking is locked first, then the
 * room, which must be of the booking's own hotel (BKG-DESK-001). The front desk's change keeps the
 * state: staff do not confirm their own change (BKG-LC-001); a booking nobody answered is refused.
 */
async function writeDeskChange(
  trx: Transaction<Database>,
  scope: DeskScope,
  input: BookingChange
): Promise<void> {
  const { deps, principal, bookingId } = scope;
  const row = await lockDeskBooking(trx, scope);
  if (row.status === StoredBookingStatus.Requested)
    throw new Conflict(REQUESTED_NOT_CHANGED, RuleId.BkgLc001);
  checkMayChange(deps, row);
  await applyBookingChange(trx, {
    deps,
    actorId: principal.id,
    bookingId,
    input,
    hotelId: row.hotel_id,
  });
}

/** UC-17: the booking moves to the room and stay of the request and keeps its state (BKG-LC-001, BKG-LC-002). */
export async function changeDeskBooking(
  scope: DeskScope,
  input: BookingChange
): Promise<DeskBooking> {
  await runTransaction(scope.deps.db, trx => writeDeskChange(trx, scope, input));
  return getDeskBooking(scope.deps, scope.principal, scope.bookingId);
}

/** Cancels the booking and writes its event in one transaction; inside the window or out of its states it is a 409 (BKG-LC-002). */
async function writeDeskCancellation(trx: Transaction<Database>, scope: DeskScope): Promise<void> {
  const { deps, principal } = scope;
  const row = await lockDeskBooking(trx, scope);
  checkMayChange(deps, row);
  await applyBookingCancellation(trx, { deps, actorId: principal.id, booking: row });
}

/** UC-17: the receptionist cancels a booking of their hotels; its stay is free again. */
export async function cancelDeskBooking(scope: DeskScope): Promise<DeskBooking> {
  await runTransaction(scope.deps.db, trx => writeDeskCancellation(trx, scope));
  return getDeskBooking(scope.deps, scope.principal, scope.bookingId);
}

/** UC-17: the rooms of the booking's own hotel free for the stay, the booking's own stay left out; nothing is written. */
export async function listDeskRoomsForChange(
  scope: DeskScope,
  query: DeskRoomsQuery
): Promise<Page<RoomOffer>> {
  const row = await readDeskRow(scope.deps, scope.principal, scope.bookingId);
  return searchFreeRooms(scope.deps, row.hotel_id, { ...query, exceptBookingId: scope.bookingId });
}
