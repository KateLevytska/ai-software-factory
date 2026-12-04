import { sql } from 'kysely';
import type { Db } from '../../core/db.ts';
import { daysBetween, nightsWithin } from '../../core/dates.ts';

export interface Period {
  from: string;
  to: string;
}

export interface StayRow {
  bookingId: number;
  hotelId: number;
  checkIn: string;
  checkOut: string;
  pricePerNight: number;
}

/** The nights of a stay inside the period and their share of the price: a stay counts where its nights are. */
export function stayShare(stay: StayRow, period: Period) {
  const nights = nightsWithin(stay.checkIn, stay.checkOut, period.from, period.to);
  return { nights, revenue: nights * stay.pricePerNight };
}

export interface HotelReportRow {
  hotelId: number;
  hotel: string;
  city: string;
  rooms: number;
  bookings: number;
  nights: number;
  revenue: number;
  occupancy: number;
  cancelled: number;
  rejected: number;
  reviews: number;
  averageStars: number | null;
}

export interface ReceptionistReportRow {
  receptionistId: number;
  name: string;
  email: string;
  hotel: string;
  status: string;
  created: number;
  confirmed: number;
  callRequests: number;
  rejected: number;
  changed: number;
  cancelled: number;
  bookings: number;
  nights: number;
  revenue: number;
}

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/** Confirmed stays with at least one night inside the period. */
async function confirmedStays(db: Db, period: Period): Promise<StayRow[]> {
  const rows = await db
    .selectFrom('bookings')
    .select(['id', 'hotel_id', 'check_in', 'check_out', 'price_per_night'])
    .where('status', '=', 'confirmed')
    .where('check_in', '<=', period.to)
    .where('check_out', '>', period.from)
    .execute();
  return rows.map((row) => ({
    bookingId: row.id,
    hotelId: row.hotel_id,
    checkIn: row.check_in,
    checkOut: row.check_out,
    pricePerNight: row.price_per_night,
  }));
}

export async function hotelReport(db: Db, period: Period): Promise<HotelReportRow[]> {
  const days = daysBetween(period.from, period.to) + 1;
  const [hotels, stays, lost, reviews] = await Promise.all([
    db
      .selectFrom('hotels as h')
      .select(['h.id', 'h.name', 'h.city'])
      .select((eb) =>
        eb
          .selectFrom('rooms as r')
          .select(eb.fn.countAll<number>().as('n'))
          .whereRef('r.hotel_id', '=', 'h.id')
          .where('r.active', '=', true)
          .as('rooms'),
      )
      .orderBy('h.city')
      .orderBy('h.name')
      .execute(),
    confirmedStays(db, period),
    db
      .selectFrom('bookings')
      .select(['hotel_id', 'status'])
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .where('status', 'in', ['cancelled', 'rejected'])
      .where('check_in', '<=', period.to)
      .where('check_out', '>', period.from)
      .groupBy(['hotel_id', 'status'])
      .execute(),
    sql<{ hotel_id: number; count: number; average: number | null }>`
      SELECT v.hotel_id, count(*) AS count, avg(v.stars) AS average
      FROM reviews v JOIN hotels h ON h.id = v.hotel_id
      WHERE (v.created_at AT TIME ZONE h.time_zone)::date BETWEEN ${period.from}::date AND ${period.to}::date
      GROUP BY v.hotel_id
    `.execute(db),
  ]);

  return hotels.map((hotel) => {
    const own = stays.filter((stay) => stay.hotelId === hotel.id).map((stay) => stayShare(stay, period));
    const nights = own.reduce((sum, share) => sum + share.nights, 0);
    const rooms = Number(hotel.rooms ?? 0);
    const lostCount = (status: string) =>
      Number(lost.find((row) => row.hotel_id === hotel.id && row.status === status)?.count ?? 0);
    const review = reviews.rows.find((row) => row.hotel_id === hotel.id);
    return {
      hotelId: hotel.id,
      hotel: hotel.name,
      city: hotel.city,
      rooms,
      bookings: own.length,
      nights,
      revenue: own.reduce((sum, share) => sum + share.revenue, 0),
      occupancy: rooms ? round((nights / (rooms * days)) * 100, 1) : 0,
      cancelled: lostCount('cancelled'),
      rejected: lostCount('rejected'),
      reviews: Number(review?.count ?? 0),
      averageStars: review?.average == null ? null : round(Number(review.average)),
    };
  });
}

export async function receptionistReport(db: Db, period: Period): Promise<ReceptionistReportRow[]> {
  const [receptionists, actions, stays] = await Promise.all([
    db
      .selectFrom('users as u')
      .innerJoin('hotels as h', 'h.id', 'u.hotel_id')
      .select(['u.id', 'u.first_name', 'u.last_name', 'u.email', 'u.status', 'h.name as hotel'])
      .where('u.role', '=', 'receptionist')
      .orderBy('h.name')
      .orderBy('u.last_name')
      .execute(),
    // The actions of the period, by the date of the hotel where they happened.
    sql<{ actor_id: number; action: string; count: number }>`
      SELECT e.actor_id, e.action, count(*) AS count
      FROM booking_events e
      JOIN bookings b ON b.id = e.booking_id
      JOIN hotels h ON h.id = b.hotel_id
      JOIN users u ON u.id = e.actor_id AND u.role = 'receptionist'
      WHERE (e.created_at AT TIME ZONE h.time_zone)::date BETWEEN ${period.from}::date AND ${period.to}::date
      GROUP BY e.actor_id, e.action
    `.execute(db),
    confirmedStays(db, period),
  ]);

  // A confirmed stay belongs to the receptionist who last confirmed, made or changed it.
  const handlers = stays.length
    ? await sql<{ booking_id: number; actor_id: number }>`
        SELECT DISTINCT ON (e.booking_id) e.booking_id, e.actor_id
        FROM booking_events e JOIN users u ON u.id = e.actor_id AND u.role = 'receptionist'
        WHERE e.booking_id IN (${sql.join(stays.map((stay) => stay.bookingId))})
          AND e.action IN ('confirmed', 'created', 'changed')
        ORDER BY e.booking_id, e.created_at DESC, e.id DESC
      `.execute(db)
    : { rows: [] };

  return receptionists.map((receptionist) => {
    const count = (action: string) =>
      Number(actions.rows.find((row) => row.actor_id === receptionist.id && row.action === action)?.count ?? 0);
    const handled = new Set(handlers.rows.filter((row) => row.actor_id === receptionist.id).map((row) => row.booking_id));
    const shares = stays.filter((stay) => handled.has(stay.bookingId)).map((stay) => stayShare(stay, period));
    return {
      receptionistId: receptionist.id,
      name: `${receptionist.first_name} ${receptionist.last_name}`,
      email: receptionist.email,
      hotel: receptionist.hotel,
      status: receptionist.status,
      created: count('created'),
      confirmed: count('confirmed'),
      callRequests: count('call_requested'),
      rejected: count('rejected'),
      changed: count('changed'),
      cancelled: count('cancelled'),
      bookings: shares.length,
      nights: shares.reduce((sum, share) => sum + share.nights, 0),
      revenue: shares.reduce((sum, share) => sum + share.revenue, 0),
    };
  });
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  return /[",\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** RFC 4180 CSV with a byte order mark, so spreadsheet programs read the Cyrillic text as UTF-8. */
export function toCsv<T>(columns: { title: string; value: (row: T) => string | number | null }[], rows: T[]): string {
  const lines = [columns.map((column) => csvCell(column.title)).join(',')];
  for (const row of rows) lines.push(columns.map((column) => csvCell(column.value(row))).join(','));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

const STATUS_LABELS: Record<string, string> = { active: 'Активний', blocked: 'Заблокований', archived: 'В архіві' };

export const HOTEL_COLUMNS: { title: string; value: (row: HotelReportRow) => string | number | null }[] = [
  { title: 'Готель', value: (row) => row.hotel },
  { title: 'Місто', value: (row) => row.city },
  { title: 'Номерів', value: (row) => row.rooms },
  { title: 'Підтверджених бронювань', value: (row) => row.bookings },
  { title: 'Ночей', value: (row) => row.nights },
  { title: 'Дохід, UAH', value: (row) => row.revenue },
  { title: 'Завантаженість, %', value: (row) => row.occupancy },
  { title: 'Скасовано', value: (row) => row.cancelled },
  { title: 'Відхилено', value: (row) => row.rejected },
  { title: 'Відгуків', value: (row) => row.reviews },
  { title: 'Середня оцінка', value: (row) => row.averageStars },
];

export const RECEPTIONIST_COLUMNS: { title: string; value: (row: ReceptionistReportRow) => string | number | null }[] = [
  { title: 'Працівник', value: (row) => row.name },
  { title: 'E-mail', value: (row) => row.email },
  { title: 'Готель', value: (row) => row.hotel },
  { title: 'Стан', value: (row) => STATUS_LABELS[row.status] ?? row.status },
  { title: 'Створено бронювань', value: (row) => row.created },
  { title: 'Підтверджено', value: (row) => row.confirmed },
  { title: 'Запитів на дзвінок', value: (row) => row.callRequests },
  { title: 'Відхилено', value: (row) => row.rejected },
  { title: 'Змінено', value: (row) => row.changed },
  { title: 'Скасовано', value: (row) => row.cancelled },
  { title: 'Бронювань у періоді', value: (row) => row.bookings },
  { title: 'Ночей', value: (row) => row.nights },
  { title: 'Дохід, UAH', value: (row) => row.revenue },
];
