import { sql, type RawBuilder } from 'kysely';
import {
  buildHotelNow,
  buildStayIsOver,
  selectBookingRows,
  type StoredBookingRow,
} from '../../core/booking-rows.ts';
import { DerivedBookingStatus, StoredBookingStatus, UserStatus } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import { selectLiveAssignments } from '../../core/hotel-assignments.ts';
import { buildContainsPattern, type PageWindow } from '../../core/page.ts';
import { RoomCategory } from '../../core/room-category.ts';
import { Role } from '../../core/security.ts';

/** A booking of the desk: the booking's row, and whom it is for — the customer's account or a visitor. */
export interface DeskRow extends StoredBookingRow {
  readonly owner_id: string | null;
  readonly owner_first_name: string | null;
  readonly owner_last_name: string | null;
  readonly owner_phone: string | null;
  readonly visitor_first_name: string | null;
  readonly visitor_last_name: string | null;
  readonly visitor_phone: string | null;
}

/** What narrows the receptionist's bookings; the receptionist's own hotels bound them always (BKG-AUTH-001). */
export interface DeskFilter {
  readonly receptionistId: string;
  /** The instant "today" and "started" are read from, in each hotel's own zone (BKG-INV-004). */
  readonly now: Date;
  readonly period?: { readonly from: string; readonly to: string };
  readonly hotelId?: string;
  readonly roomId?: string;
  readonly statuses: readonly (StoredBookingStatus | DerivedBookingStatus)[];
  readonly guest?: string;
}

type StatusCondition = (now: Date) => RawBuilder<boolean>;

const isStarted: StatusCondition = now =>
  sql<boolean>`${buildHotelNow(now)} >= (lower(bookings.stay) + hotels.check_in_time)`;
const isCompleted: StatusCondition = buildStayIsOver;
const matchStored =
  (status: StoredBookingStatus): StatusCondition =>
  () =>
    sql<boolean>`bookings.status = ${status}`;

/**
 * The states of the contract as conditions on the stored row: CONFIRMED is IN_PROGRESS from the hotel's
 * check-in time and COMPLETED from the check-out day, as `deriveBookingStatus` says (BKG-LC-001).
 */
const STATUS_CONDITIONS: Record<StoredBookingStatus | DerivedBookingStatus, StatusCondition> = {
  [StoredBookingStatus.Requested]: matchStored(StoredBookingStatus.Requested),
  [StoredBookingStatus.NeedsCall]: matchStored(StoredBookingStatus.NeedsCall),
  [StoredBookingStatus.Rejected]: matchStored(StoredBookingStatus.Rejected),
  [StoredBookingStatus.Cancelled]: matchStored(StoredBookingStatus.Cancelled),
  [StoredBookingStatus.Confirmed]: now =>
    sql<boolean>`${matchStored(StoredBookingStatus.Confirmed)(now)} AND NOT ${isStarted(now)}`,
  [DerivedBookingStatus.InProgress]: now =>
    sql<boolean>`${matchStored(StoredBookingStatus.Confirmed)(now)} AND ${isStarted(now)} AND NOT ${isCompleted(now)}`,
  [DerivedBookingStatus.Completed]: now =>
    sql<boolean>`${matchStored(StoredBookingStatus.Confirmed)(now)} AND ${isCompleted(now)}`,
};

/** The hotels the receptionist serves, deleted ones too: their bookings stay on the desk. */
const selectServedHotelIds = (db: Executor, receptionistId: string) =>
  db.selectFrom('hotel_receptionists').select('hotel_id').where('user_id', '=', receptionistId);

/** Whether the hotel is one the receptionist serves, deleted or not. */
export async function isHotelServed(
  db: Executor,
  query: { receptionistId: string; hotelId: string }
): Promise<boolean> {
  const row = await selectServedHotelIds(db, query.receptionistId)
    .where('hotel_id', '=', query.hotelId)
    .executeTakeFirst();
  return row !== undefined;
}

/** The id of the active customer's account of an e-mail, whatever its letter case; none for a staff account, a blocked or an archived one. */
export async function findCustomerId(db: Executor, email: string): Promise<string | undefined> {
  const row = await db
    .selectFrom('users')
    .select('id')
    .where(sql<string>`lower(email)`, '=', email.toLowerCase())
    .where('role', '=', Role.Customer)
    .where('status', '=', UserStatus.Active)
    .executeTakeFirst();
  return row?.id;
}

/** Whether the room is one of the hotels the receptionist serves, deleted or not. */
export async function isRoomServed(
  db: Executor,
  query: { receptionistId: string; roomId: string }
): Promise<boolean> {
  const row = await db
    .selectFrom('rooms')
    .select('id')
    .where('id', '=', query.roomId)
    .where('hotel_id', 'in', selectServedHotelIds(db, query.receptionistId))
    .executeTakeFirst();
  return row !== undefined;
}

/** The bookings with their guests, of the receptionist's hotels only: another hotel's booking is never loaded. */
function selectDeskRows(db: Executor, receptionistId: string) {
  return selectBookingRows(db)
    .leftJoin('users', 'users.id', 'bookings.owner_id')
    .select([
      'bookings.owner_id',
      'users.first_name as owner_first_name',
      'users.last_name as owner_last_name',
      'users.phone as owner_phone',
      'bookings.visitor_first_name',
      'bookings.visitor_last_name',
      'bookings.visitor_phone',
    ])
    .where('rooms.hotel_id', 'in', selectServedHotelIds(db, receptionistId));
}

/** One booking of the receptionist's hotels, to be read as it is or locked. */
const selectDeskRow = (db: Executor, query: { receptionistId: string; bookingId: string }) =>
  selectDeskRows(db, query.receptionistId).where('bookings.id', '=', query.bookingId);

/** The booking of the receptionist's hotels; another hotel's, a missing one: `undefined`. */
export function findDeskRow(
  db: Executor,
  query: { receptionistId: string; bookingId: string }
): Promise<DeskRow | undefined> {
  return selectDeskRow(db, query).executeTakeFirst();
}

const GUEST_NAME = sql<string>`concat_ws(' ', coalesce(users.first_name, bookings.visitor_first_name), coalesce(users.last_name, bookings.visitor_last_name))`;
const GUEST_PHONE = sql<string>`coalesce(users.phone, bookings.visitor_phone)`;

function selectFilteredRows(db: Executor, filter: DeskFilter) {
  const pattern = buildContainsPattern(filter.guest ?? '');
  const statusConditions = filter.statuses.map(status => STATUS_CONDITIONS[status](filter.now));
  const guestConditions = [
    sql<boolean>`${GUEST_NAME} ILIKE ${pattern}`,
    sql<boolean>`${GUEST_PHONE} ILIKE ${pattern}`,
  ];
  return selectDeskRows(db, filter.receptionistId)
    .$if(filter.period !== undefined, rows =>
      rows
        .where(sql<boolean>`lower(bookings.stay) <= ${filter.period?.to}::date`)
        .where(sql<boolean>`upper(bookings.stay) > ${filter.period?.from}::date`)
    )
    .$if(filter.hotelId !== undefined, rows => rows.where('hotels.id', '=', filter.hotelId ?? ''))
    .$if(filter.roomId !== undefined, rows => rows.where('rooms.id', '=', filter.roomId ?? ''))
    .$if(statusConditions.length > 0, rows =>
      rows.where(condition => condition.or(statusConditions))
    )
    .$if(filter.guest !== undefined, rows =>
      rows.where(condition => condition.or(guestConditions))
    );
}

/**
 * One page of the receptionist's bookings: the stays not over yet by check-in ascending, then those
 * over by check-in descending (over: check-out on or before today in the hotel's zone), ties by id.
 */
export function listDeskRows(
  db: Executor,
  filter: DeskFilter,
  window: PageWindow
): Promise<DeskRow[]> {
  const over = buildStayIsOver(filter.now);
  const checkInDay = sql<number>`(lower(bookings.stay) - DATE '2000-01-01')`;
  return selectFilteredRows(db, filter)
    .orderBy(over)
    .orderBy(sql`${checkInDay} * CASE WHEN ${over} THEN -1 ELSE 1 END`)
    .orderBy('bookings.id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countDeskRows(db: Executor, filter: DeskFilter): Promise<number> {
  const row = await db
    .selectFrom(selectFilteredRows(db, filter).as('desk_rows'))
    .select(sql<string>`count(*)`.as('total'))
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

/** A hotel the receptionist serves now, with the rooms the desk offers. */
export interface DeskHotelRow {
  readonly id: string;
  readonly name: string;
  readonly time_zone: string;
  readonly rooms: readonly {
    readonly id: string;
    readonly name: string;
    readonly category: RoomCategory;
    readonly capacity: number;
  }[];
}

/** The hotels the receptionist serves that are not deleted, by name, each with its rooms that are not deleted, by name. */
export async function listServedHotelRows(
  db: Executor,
  receptionistId: string
): Promise<DeskHotelRow[]> {
  const hotels = await selectLiveAssignments(db, [receptionistId])
    .select(['hotels.id', 'hotels.name', 'hotels.time_zone'])
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .execute();
  if (!hotels.length) return [];
  const rooms = await db
    .selectFrom('rooms')
    .select(['id', 'hotel_id', 'name', 'category', 'capacity'])
    .where(
      'hotel_id',
      'in',
      hotels.map(hotel => hotel.id)
    )
    .where('deleted_at', 'is', null)
    .orderBy('name')
    .orderBy('id')
    .execute();
  return hotels.map(hotel => ({
    ...hotel,
    rooms: rooms
      .filter(room => room.hotel_id === hotel.id)
      .map(room => ({ ...room, category: room.category as RoomCategory })),
  }));
}

/**
 * The booking of the receptionist's hotels, its row locked until the transaction ends: two answers to
 * one booking take turns, and the second reads what the first wrote (BKG-LC-001). Another hotel's
 * booking is never loaded (BKG-AUTH-001).
 */
export function lockDeskRow(
  db: Executor,
  query: { receptionistId: string; bookingId: string }
): Promise<DeskRow | undefined> {
  return selectDeskRow(db, query).forUpdate('bookings').executeTakeFirst();
}

/** The state a booking is answered with and, for a rejection, the reason the customer sees. */
export interface BookingAnswerRow {
  readonly status: StoredBookingStatus;
  readonly rejection_reason?: string;
}

/** Stores the answer in the booking's own row; the rejected booking frees its stay (BKG-LC-001). */
export async function updateAnswerRow(
  db: Executor,
  bookingId: string,
  answer: BookingAnswerRow
): Promise<void> {
  await db.updateTable('bookings').set(answer).where('id', '=', bookingId).execute();
}
