// Queries on bookings, their events and reviews. The state a person sees is derived here, in each
// hotel's zone, at read time (BKG-LC-001: a read never writes). Never opens a transaction.
import { sql, type Insertable, type RawBuilder, type Selectable, type Updateable } from 'kysely';
import { BookingEventType, BookingStatus, HOLDING_STATUSES } from '../../core/booking.ts';
import type { Executor } from '../../core/db.ts';
import { fetchPage } from '../../core/paging.ts';
import type { BookingsTable, ReviewsTable } from '../../core/db-schema.ts';
import type { Stay } from '../../core/stay.ts';
import { BookingTab } from './schemas.ts';

export interface BookingRow {
  readonly id: string;
  readonly hotel_id: string;
  readonly hotel_name: string;
  readonly hotel_city: string;
  readonly hotel_country: string;
  readonly time_zone: string;
  readonly check_in_time: string;
  readonly room_id: string;
  readonly room_name: string;
  readonly room_category: string;
  readonly photo_key: string | null;
  readonly check_in: string;
  readonly check_out: string;
  readonly guests: number;
  readonly status: BookingStatus;
  readonly derived_status: BookingStatus;
  readonly reason: string | null;
  readonly decided_at: Date | null;
  readonly created_at: Date;
  readonly price_per_night: string;
  readonly owner_id: string | null;
  readonly owner_first_name: string | null;
  readonly owner_last_name: string | null;
  readonly owner_phone: string | null;
  readonly visitor_first_name: string | null;
  readonly visitor_last_name: string | null;
  readonly visitor_phone: string | null;
  readonly has_review: boolean;
}

/** Who reads: the owner (their own bookings only) or staff (their hotels only), BKG-AUTH-001. */
export interface BookingScope {
  readonly ownerId?: string;
  readonly hotelIds?: readonly string[];
}

/** Today in the booking's hotel's zone. */
const readHotelToday = (now: Date) =>
  sql<string>`(${now}::timestamptz AT TIME ZONE hotels.time_zone)::date`;

/** The stored state as a person sees it: a confirmed stay is in progress, then completed. */
function selectDerivedStatus(now: Date) {
  const today = readHotelToday(now);
  return sql<BookingStatus>`CASE
    WHEN bookings.status = ${BookingStatus.Confirmed} AND bookings.check_out <= ${today}
      THEN ${BookingStatus.Completed}
    WHEN bookings.status = ${BookingStatus.Confirmed} AND bookings.check_in <= ${today}
      THEN ${BookingStatus.InProgress}
    ELSE bookings.status END`;
}

/** A booking with its hotel, room, owner and review, scoped to who reads it. */
function selectBookings(db: Executor, scope: BookingScope, now: Date) {
  return db
    .selectFrom('bookings')
    .innerJoin('hotels', 'hotels.id', 'bookings.hotel_id')
    .innerJoin('rooms', 'rooms.id', 'bookings.room_id')
    .leftJoin('users as owner', 'owner.id', 'bookings.owner_id')
    .select([
      'bookings.id',
      'bookings.hotel_id',
      'hotels.name as hotel_name',
      'hotels.city as hotel_city',
      'hotels.country as hotel_country',
      'hotels.time_zone',
      'hotels.check_in_time',
      'bookings.room_id',
      'rooms.name as room_name',
      'rooms.category as room_category',
      sql<string | null>`coalesce(
        (SELECT room_photos.file_key FROM room_photos WHERE room_photos.room_id = rooms.id
          ORDER BY room_photos.position LIMIT 1),
        (SELECT hotel_photos.file_key FROM hotel_photos WHERE hotel_photos.hotel_id = hotels.id
          ORDER BY hotel_photos.position LIMIT 1))`.as('photo_key'),
      'bookings.check_in',
      'bookings.check_out',
      'bookings.guests',
      'bookings.status',
      selectDerivedStatus(now).as('derived_status'),
      'bookings.reason',
      'bookings.decided_at',
      'bookings.created_at',
      'bookings.price_per_night',
      'bookings.owner_id',
      'owner.first_name as owner_first_name',
      'owner.last_name as owner_last_name',
      'owner.phone as owner_phone',
      'bookings.visitor_first_name',
      'bookings.visitor_last_name',
      'bookings.visitor_phone',
      sql<boolean>`EXISTS (SELECT 1 FROM reviews WHERE reviews.booking_id = bookings.id)`.as(
        'has_review'
      ),
    ])
    .$if(scope.ownerId !== undefined, query =>
      query.where('bookings.owner_id', '=', scope.ownerId ?? '')
    )
    .$if(scope.hotelIds !== undefined, query =>
      query.where('bookings.hotel_id', 'in', scope.hotelIds?.length ? scope.hotelIds : [''])
    );
}

/** One booking the reader may see; locked for the change when `forUpdate` (BKG-AUTH-001). */
export async function findBooking(
  db: Executor,
  booking: { id: string; scope: BookingScope; now: Date; forUpdate?: boolean }
): Promise<BookingRow | undefined> {
  return selectBookings(db, booking.scope, booking.now)
    .where('bookings.id', '=', booking.id)
    .$if(Boolean(booking.forUpdate), query => query.forUpdate('bookings'))
    .executeTakeFirst();
}

const TAB_FILTERS: Readonly<Record<BookingTab, (now: Date) => RawBuilder<boolean>>> = {
  [BookingTab.Upcoming]: (now: Date) =>
    sql<boolean>`bookings.status IN (${sql.join(HOLDING_STATUSES)}) AND bookings.check_out > ${readHotelToday(now)}`,
  [BookingTab.Past]: (now: Date) =>
    sql<boolean>`bookings.status IN (${sql.join(HOLDING_STATUSES)}) AND bookings.check_out <= ${readHotelToday(now)}`,
  [BookingTab.Cancelled]: () =>
    sql<boolean>`bookings.status IN (${BookingStatus.Rejected}, ${BookingStatus.Cancelled})`,
};

export interface OwnerBookingsQuery {
  readonly ownerId: string;
  readonly tab: BookingTab;
  readonly page: number;
  readonly size: number;
  readonly now: Date;
}

/** The owner's bookings of a tab: upcoming nearest first, the others newest stay first. */
export async function listOwnerBookings(
  db: Executor,
  query: OwnerBookingsQuery
): Promise<{ rows: BookingRow[]; total: number }> {
  const filter = TAB_FILTERS[query.tab](query.now);
  const base = selectBookings(db, { ownerId: query.ownerId }, query.now).where(filter);
  const direction = query.tab === BookingTab.Upcoming ? 'asc' : 'desc';
  return fetchPage(query, {
    readRows: (limit, offset) =>
      base
        .orderBy('bookings.check_in', direction)
        .orderBy('bookings.id')
        .limit(limit)
        .offset(offset)
        .execute(),
    readCount: () =>
      db
        .selectFrom('bookings')
        .innerJoin('hotels', 'hotels.id', 'bookings.hotel_id')
        .select(eb => eb.fn.countAll<string>().as('count'))
        .where('bookings.owner_id', '=', query.ownerId)
        .where(filter)
        .executeTakeFirstOrThrow(),
  });
}

export interface DeskFilters {
  readonly hotelIds: readonly string[];
  readonly period?: Stay;
  readonly roomId?: string;
  readonly statuses?: readonly BookingStatus[];
  readonly query?: string;
  readonly page: number;
  readonly size: number;
  readonly now: Date;
}

/** The staff's bookings with the desk's filter, nearest check-in first (BKG-DESK-001). */
export async function listDeskBookings(
  db: Executor,
  filters: DeskFilters
): Promise<{ rows: BookingRow[]; total: number }> {
  const pattern = `%${(filters.query ?? '').replace(/[\\%_]/g, '\\$&')}%`;
  const base = selectBookings(db, { hotelIds: filters.hotelIds }, filters.now)
    .$if(filters.period !== undefined, query =>
      query
        .where('bookings.check_in', '<', filters.period?.checkOut ?? '')
        .where('bookings.check_out', '>', filters.period?.checkIn ?? '')
    )
    .$if(Boolean(filters.roomId), query =>
      query.where('bookings.room_id', '=', filters.roomId ?? '')
    )
    .$if(Boolean(filters.statuses?.length), query =>
      query.where(selectDerivedStatus(filters.now), 'in', filters.statuses ?? [])
    )
    .$if(Boolean(filters.query), query =>
      query.where(eb =>
        eb.or([
          eb(sql<string>`concat_ws(' ', owner.first_name, owner.last_name)`, 'ilike', pattern),
          eb(
            sql<string>`concat_ws(' ', bookings.visitor_first_name, bookings.visitor_last_name)`,
            'ilike',
            pattern
          ),
          eb('bookings.visitor_phone', 'ilike', pattern),
          eb('owner.phone', 'ilike', pattern),
        ])
      )
    );
  return fetchPage(filters, {
    readRows: (limit, offset) =>
      base
        .orderBy('bookings.check_in')
        .orderBy('bookings.id')
        .limit(limit)
        .offset(offset)
        .execute(),
    readCount: () =>
      base
        .clearSelect()
        .select(eb => eb.fn.countAll<string>().as('count'))
        .executeTakeFirstOrThrow(),
  });
}

export async function insertBooking(
  db: Executor,
  booking: Insertable<BookingsTable>
): Promise<string> {
  const row = await db
    .insertInto('bookings')
    .values(booking)
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

export async function updateBooking(
  db: Executor,
  id: string,
  changes: Updateable<BookingsTable>
): Promise<void> {
  await db.updateTable('bookings').set(changes).where('id', '=', id).execute();
}

/** The room a booking takes, with its hotel, read with a share lock: a capacity change waits (BKG-INV-002). */
export async function lockRoomForShare(
  db: Executor,
  roomId: string
): Promise<
  | {
      id: string;
      hotel_id: string;
      capacity: number;
      price_per_night: string;
      time_zone: string;
    }
  | undefined
> {
  return db
    .selectFrom('rooms')
    .innerJoin('hotels', 'hotels.id', 'rooms.hotel_id')
    .select([
      'rooms.id',
      'rooms.hotel_id',
      'rooms.capacity',
      'rooms.price_per_night',
      'hotels.time_zone',
    ])
    .where('rooms.id', '=', roomId)
    .where('rooms.deleted_at', 'is', null)
    .where('hotels.deleted_at', 'is', null)
    .forShare('rooms')
    .executeTakeFirst();
}

/** The event of a change, in the change's transaction (BKG-EVT-001). */
export async function insertEvent(
  db: Executor,
  event: {
    type: BookingEventType;
    bookingId: string;
    actorId: string;
    reason: string | null;
    at: Date;
  }
): Promise<void> {
  await db
    .insertInto('booking_events')
    .values({
      type: event.type,
      booking_id: event.bookingId,
      actor_id: event.actorId,
      reason: event.reason,
      created_at: event.at,
    })
    .execute();
}

export async function insertReview(
  db: Executor,
  review: Insertable<ReviewsTable>
): Promise<Selectable<ReviewsTable>> {
  return db.insertInto('reviews').values(review).returningAll().executeTakeFirstOrThrow();
}
