import { sql, type Selectable } from 'kysely';
import {
  buildStayIsOver,
  selectBookingRows as selectCoreBookingRows,
  type StoredBookingRow,
} from '../../core/booking-rows.ts';
import { StoredBookingStatus, type Database } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { PageWindow } from '../../core/page.ts';
import { BookingTab } from './schemas.ts';

/** A booking with its room and hotel, as the customer's details show it, and whether it has a review. */
export interface BookingRow extends StoredBookingRow {
  readonly has_review: boolean;
}

function selectBookingRows(db: Executor) {
  return selectCoreBookingRows(db).select(
    sql<boolean>`EXISTS (SELECT 1 FROM reviews WHERE reviews.booking_id = bookings.id)`.as(
      'has_review'
    )
  );
}

/** The customer's own booking: the owner is part of the query, so another customer's booking is never loaded (BKG-AUTH-001). */
function selectOwnedBooking(db: Executor, query: { bookingId: string; ownerId: string }) {
  return selectBookingRows(db)
    .where('bookings.id', '=', query.bookingId)
    .where('bookings.owner_id', '=', query.ownerId);
}

export function findOwnedBookingRow(
  db: Executor,
  query: { bookingId: string; ownerId: string }
): Promise<BookingRow | undefined> {
  return selectOwnedBooking(db, query).executeTakeFirst();
}

/**
 * The same booking, its row locked until the transaction ends (the room and the hotel are not locked):
 * a change and a cancellation of one booking at once take turns, and the second reads what the first
 * wrote (BKG-LC-002).
 */
export function lockOwnedBookingRow(
  db: Executor,
  query: { bookingId: string; ownerId: string }
): Promise<BookingRow | undefined> {
  return selectOwnedBooking(db, query).forUpdate('bookings').executeTakeFirst();
}

/**
 * What each tab holds, by the stored state and by whether the check-out date has come in the hotel's
 * zone (`over`; `undefined` = either). CONFIRMED is IN_PROGRESS or COMPLETED only in how it is shown,
 * so upcoming and past read the same stored states; a booking nobody answered stays REQUESTED and
 * moves to past once its stay is over (BKG-LC-001).
 */
const OPEN_STATUSES = [
  StoredBookingStatus.Requested,
  StoredBookingStatus.NeedsCall,
  StoredBookingStatus.Confirmed,
];
enum SortOrder {
  Ascending = 'asc',
  Descending = 'desc',
}

const TAB_RULES: Record<
  BookingTab,
  {
    readonly statuses: readonly StoredBookingStatus[];
    readonly over: boolean | undefined;
    readonly order: SortOrder;
  }
> = {
  [BookingTab.Upcoming]: { statuses: OPEN_STATUSES, over: false, order: SortOrder.Ascending },
  [BookingTab.Past]: { statuses: OPEN_STATUSES, over: true, order: SortOrder.Descending },
  [BookingTab.Cancelled]: {
    statuses: [StoredBookingStatus.Cancelled, StoredBookingStatus.Rejected],
    over: undefined,
    order: SortOrder.Descending,
  },
};

/** Whose bookings, of which tab, and the instant "today" is read from, in each hotel's own zone (BKG-INV-004). */
export interface TabQuery {
  readonly ownerId: string;
  readonly tab: BookingTab;
  readonly now: Date;
}

function selectTabRows(db: Executor, query: TabQuery) {
  const rule = TAB_RULES[query.tab];
  return selectBookingRows(db)
    .where('bookings.owner_id', '=', query.ownerId)
    .where('bookings.status', 'in', [...rule.statuses])
    .$if(rule.over !== undefined, rows =>
      rows.where(sql<boolean>`${buildStayIsOver(query.now)} = ${rule.over}`)
    );
}

/** One page of the customer's bookings of a tab, in the tab's order, ties by id. */
export function listOwnedBookingRows(
  db: Executor,
  query: TabQuery,
  window: PageWindow
): Promise<BookingRow[]> {
  return selectTabRows(db, query)
    .orderBy(sql`lower(bookings.stay)`, TAB_RULES[query.tab].order)
    .orderBy('bookings.id')
    .limit(window.limit)
    .offset(window.offset)
    .execute();
}

export async function countOwnedBookingRows(db: Executor, query: TabQuery): Promise<number> {
  const row = await db
    .selectFrom(selectTabRows(db, query).as('tab_rows'))
    .select(sql<string>`count(*)`.as('total'))
    .executeTakeFirstOrThrow();
  return Number(row.total);
}

/**
 * The phone of the customer's account, the row locked until the transaction ends: two bookings of one
 * customer at once take turns, so the phone of the first is the one the second finds.
 */
export async function lockPhoneOfAccount(db: Executor, userId: string): Promise<string | null> {
  const row = await db
    .selectFrom('users')
    .select('phone')
    .where('id', '=', userId)
    .forUpdate()
    .executeTakeFirstOrThrow();
  return row.phone;
}

export async function setPhoneOfAccount(
  db: Executor,
  userId: string,
  phone: string
): Promise<void> {
  await db.updateTable('users').set({ phone }).where('id', '=', userId).execute();
}

/** What a review is made of: the booking it is of, what the customer gave and when (the product's clock). */
export interface NewReview {
  readonly bookingId: string;
  readonly rating: number | null;
  readonly comment: string | null;
  readonly createdAt: Date;
}

/** The booking's one review; a second one is refused by `uq_reviews_booking` (BKG-REV-001). */
export function insertReviewRow(
  db: Executor,
  review: NewReview
): Promise<Selectable<Database['reviews']>> {
  return db
    .insertInto('reviews')
    .values({
      booking_id: review.bookingId,
      rating: review.rating,
      comment: review.comment,
      created_at: review.createdAt,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}
