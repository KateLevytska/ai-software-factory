import { sql } from 'kysely';
import { BookingEventType, StoredBookingStatus, UserStatus } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import { Role } from '../../core/security.ts';

/** The period of a report: both days inclusive, and the hotel when it is one. */
export interface ReportPeriod {
  readonly from: string;
  readonly to: string;
  readonly hotelId?: string;
}

export interface ActionCounts {
  readonly confirmed: number;
  readonly rejected: number;
  readonly callsRequested: number;
  readonly created: number;
}

export interface ReportReceptionist {
  readonly id: string;
  readonly email: string;
  readonly first_name: string | null;
  readonly last_name: string | null;
}

export interface HotelNights {
  readonly nights: number;
  readonly revenue: string;
}

export interface HotelReviews {
  readonly reviews: number;
  readonly meanRating: number | null;
}

export interface ReportHotel {
  readonly id: string;
  readonly name: string;
}

/** The day an instant falls on in the zone of the joined hotel `h` (BKG-INV-004). */
const buildLocalDay = (column: string) =>
  sql<string>`(${sql.ref(column)} AT TIME ZONE h.time_zone)::date`;

/** Whether the instant's day, in the zone of the hotel `h`, is inside the period. */
const isDayInPeriod = (column: string, period: ReportPeriod) =>
  sql<boolean>`${buildLocalDay(column)} BETWEEN ${period.from}::date AND ${period.to}::date`;

/** The zones of every hotel that is not deleted. */
export async function listReportZones(db: Executor): Promise<string[]> {
  const rows = await db
    .selectFrom('hotels')
    .select('time_zone')
    .distinct()
    .where('deleted_at', 'is', null)
    .execute();
  return rows.map(row => row.time_zone);
}

/** The booking events of receptionists in the period, counted by the receptionist who caused them (BKG-EVT-001). */
export async function countActionsByReceptionist(
  db: Executor,
  period: ReportPeriod
): Promise<Map<string, ActionCounts>> {
  const { hotelId } = period;
  const rows = await db
    .selectFrom('booking_events as e')
    .innerJoin('hotels as h', 'h.id', 'e.hotel_id')
    .innerJoin('users as u', 'u.id', 'e.actor_id')
    .select(({ fn }) => [
      'e.actor_id',
      fn.countAll().filterWhere('e.type', '=', BookingEventType.Confirmed).as('confirmed'),
      fn.countAll().filterWhere('e.type', '=', BookingEventType.Rejected).as('rejected'),
      fn
        .countAll()
        .filterWhere('e.type', '=', BookingEventType.CallRequested)
        .as('calls_requested'),
      fn.countAll().filterWhere('e.type', '=', BookingEventType.Created).as('created'),
    ])
    .where('u.role', '=', Role.Receptionist)
    .where(isDayInPeriod('e.occurred_at', period))
    .$if(hotelId !== undefined, query => query.where('e.hotel_id', '=', hotelId ?? ''))
    .groupBy('e.actor_id')
    .execute();
  return new Map(
    rows.map(row => [
      row.actor_id,
      {
        confirmed: Number(row.confirmed),
        rejected: Number(row.rejected),
        callsRequested: Number(row.calls_requested),
        created: Number(row.created),
      },
    ])
  );
}

/**
 * The receptionists a staff report lists: those who acted in the period, and the ones that are not
 * archived (of the hotel when it is one).
 */
export function listReceptionists(
  db: Executor,
  hotelId: string | undefined,
  actorIds: readonly string[]
): Promise<ReportReceptionist[]> {
  return db
    .selectFrom('users')
    .select(['id', 'email', 'first_name', 'last_name'])
    .where('role', '=', Role.Receptionist)
    .where(eb =>
      eb.or([
        eb.and([
          eb('status', '<>', UserStatus.Archived),
          hotelId === undefined
            ? eb.val(true)
            : eb.exists(
                eb
                  .selectFrom('hotel_receptionists')
                  .select('user_id')
                  .whereRef('hotel_receptionists.user_id', '=', 'users.id')
                  .where('hotel_receptionists.hotel_id', '=', hotelId)
              ),
        ]),
        actorIds.length ? eb('id', 'in', actorIds) : eb.val(false),
      ])
    )
    .orderBy('email')
    .orderBy('id')
    .execute();
}

/** The bookings of the hotels (a deleted hotel's too) with the zone of each, narrowed to the hotel when it is one. */
function selectBookingsOfHotels(db: Executor, hotelId: string | undefined) {
  return db
    .selectFrom('bookings as b')
    .innerJoin('rooms as r', 'r.id', 'b.room_id')
    .innerJoin('hotels as h', 'h.id', 'r.hotel_id')
    .$if(hotelId !== undefined, query => query.where('h.id', '=', hotelId ?? ''));
}

/** Bookings made in the period, by the day each was made in its hotel's zone. */
export async function countBookingsCreated(
  db: Executor,
  period: ReportPeriod
): Promise<Map<string, number>> {
  const rows = await selectBookingsOfHotels(db, period.hotelId)
    .select(({ fn }) => ['h.id', fn.countAll().as('created')])
    .where(isDayInPeriod('b.created_at', period))
    .groupBy('h.id')
    .execute();
  return new Map(rows.map(row => [row.id, Number(row.created)]));
}

/**
 * The nights of CONFIRMED bookings (IN_PROGRESS and COMPLETED are stored as CONFIRMED) that lie inside
 * the period, and their share of the price: the price divided by the booking's nights, per night inside
 * (BKG-RPT-001). Stays are dates, so no zone is involved; the sum stays in `numeric`.
 */
export async function sumNightsAndRevenue(
  db: Executor,
  period: ReportPeriod
): Promise<Map<string, HotelNights>> {
  const inside = sql`(b.stay * daterange(${period.from}::date, ${period.to}::date + 1, '[)'))`;
  const rows = await selectBookingsOfHotels(db, period.hotelId)
    .select([
      'h.id',
      sql<string>`sum(upper(${inside}) - lower(${inside}))`.as('nights'),
      sql<string>`round(sum(b.price * (upper(${inside}) - lower(${inside})) / (upper(b.stay) - lower(b.stay))), 2)`.as(
        'revenue'
      ),
    ])
    .where('b.status', '=', StoredBookingStatus.Confirmed)
    .where(sql<boolean>`b.stay && ${inside}`)
    .groupBy('h.id')
    .execute();
  return new Map(rows.map(row => [row.id, { nights: Number(row.nights), revenue: row.revenue }]));
}

/** The reviews left in the period, by the day each was left in its hotel's zone: their number and the mean of their ratings (BKG-REV-001). */
export async function summarizeReviews(
  db: Executor,
  period: ReportPeriod
): Promise<Map<string, HotelReviews>> {
  const rows = await selectBookingsOfHotels(db, period.hotelId)
    .innerJoin('reviews as rv', 'rv.booking_id', 'b.id')
    .select(({ fn }) => [
      'h.id',
      fn.countAll().as('reviews'),
      sql<string | null>`round(avg(rv.rating), 1)`.as('mean_rating'),
    ])
    .where(isDayInPeriod('rv.created_at', period))
    .groupBy('h.id')
    .execute();
  return new Map(
    rows.map(row => [
      row.id,
      {
        reviews: Number(row.reviews),
        meanRating: row.mean_rating === null ? null : Number(row.mean_rating),
      },
    ])
  );
}

/** The hotels a report lists: every one that is not deleted, and a deleted one that has something in the period. */
export function listReportHotels(
  db: Executor,
  hotelId: string | undefined,
  activeHotelIds: readonly string[]
): Promise<ReportHotel[]> {
  return db
    .selectFrom('hotels')
    .select(['id', 'name'])
    .where(eb =>
      eb.or([
        eb('deleted_at', 'is', null),
        activeHotelIds.length ? eb('id', 'in', activeHotelIds) : eb.val(false),
      ])
    )
    .$if(hotelId !== undefined, query => query.where('id', '=', hotelId ?? ''))
    .orderBy('name')
    .orderBy('id')
    .execute();
}
