import { sql, type RawBuilder } from 'kysely';
import type { Db } from '../../core/db.ts';
import { ACTIVE_BOOKING_STATUSES, type Room } from '../../core/db-types.ts';
import { daysBetween } from '../../core/dates.ts';
import { fileUrl } from '../../core/storage.ts';

const active = sql.join(ACTIVE_BOOKING_STATUSES.map((status) => sql.lit(status)));

/** A SQL condition: no booking holds room `r` for any night of [checkIn, checkOut). */
export function roomIsFree(checkIn: string, checkOut: string, excludeBookingId: number | null = null): RawBuilder<boolean> {
  return sql<boolean>`NOT EXISTS (
    SELECT 1 FROM bookings b
    WHERE b.room_id = r.id
      AND b.status IN (${active})
      AND daterange(b.check_in, b.check_out, '[)') && daterange(${checkIn}::date, ${checkOut}::date, '[)')
      ${excludeBookingId === null ? sql`` : sql`AND b.id <> ${excludeBookingId}`}
  )`;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export type HotelSort = 'popularity' | 'price_asc' | 'price_desc';

export interface HotelSearch {
  q?: string;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  priceMin?: number;
  priceMax?: number;
  amenities: string[];
  sort: HotelSort;
  limit: number;
  offset: number;
  now: Date;
}

interface HotelCardRow {
  id: number;
  name: string;
  city: string;
  address: string;
  amenities: string[];
  price_from: number;
  photo_key: string | null;
  score: number | null;
  reviews_count: number;
  popularity: number;
  total: number;
}

/** The hotel list: hotels with a room for the guests (free on the dates, if given) in the price range. */
export async function searchHotels(db: Db, search: HotelSearch) {
  const { q, checkIn, checkOut, guests, priceMin, priceMax, amenities, sort, limit, offset, now } = search;
  const roomConditions: RawBuilder<unknown>[] = [sql`r.active`, sql`r.capacity >= ${guests}`];
  if (priceMin !== undefined) roomConditions.push(sql`r.price_per_night >= ${priceMin}`);
  if (priceMax !== undefined) roomConditions.push(sql`r.price_per_night <= ${priceMax}`);
  if (checkIn && checkOut) {
    roomConditions.push(sql`${checkIn}::date >= (${now}::timestamptz AT TIME ZONE h.time_zone)::date`);
    roomConditions.push(roomIsFree(checkIn, checkOut));
  }
  const hotelConditions: RawBuilder<unknown>[] = [sql`true`];
  if (q?.trim()) {
    const pattern = `%${escapeLike(q.trim())}%`;
    hotelConditions.push(sql`(h.city ILIKE ${pattern} OR h.name ILIKE ${pattern})`);
  }
  if (amenities.length) hotelConditions.push(sql`h.amenities @> ${amenities}::text[]`);

  const order = {
    popularity: sql`popularity DESC, score DESC NULLS LAST, h.name`,
    price_asc: sql`price_from ASC, h.name`,
    price_desc: sql`price_from DESC, h.name`,
  }[sort];

  const { rows } = await sql<HotelCardRow>`
    SELECT h.id, h.name, h.city, h.address, h.amenities,
      min(r.price_per_night)::int AS price_from,
      (SELECT p.storage_key FROM photos p WHERE p.hotel_id = h.id ORDER BY p.position, p.id LIMIT 1) AS photo_key,
      (SELECT round(avg(v.stars), 2) FROM reviews v WHERE v.hotel_id = h.id) AS score,
      (SELECT count(*) FROM reviews v WHERE v.hotel_id = h.id) AS reviews_count,
      (SELECT count(*) FROM bookings b WHERE b.hotel_id = h.id AND b.status NOT IN ('rejected', 'cancelled')
         AND b.created_at > ${now}::timestamptz - interval '365 days') AS popularity,
      count(*) OVER () AS total
    FROM hotels h
    JOIN rooms r ON r.hotel_id = h.id AND ${sql.join(roomConditions, sql` AND `)}
    WHERE ${sql.join(hotelConditions, sql` AND `)}
    GROUP BY h.id
    ORDER BY ${order}
    LIMIT ${limit} OFFSET ${offset}
  `.execute(db);

  return { items: rows.map(presentHotelCard), total: rows[0]?.total ?? 0 };
}

export function presentHotelCard(row: Omit<HotelCardRow, 'total' | 'popularity'>) {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    address: row.address,
    amenities: row.amenities,
    priceFrom: row.price_from,
    photoUrl: fileUrl(row.photo_key),
    score: row.score === null ? null : Number(row.score),
    reviewsCount: Number(row.reviews_count),
  };
}

export type HotelCard = ReturnType<typeof presentHotelCard>;

export async function photosOf(db: Db, owner: { hotelId: number } | { roomIds: number[] }) {
  let query = db.selectFrom('photos').select(['id', 'hotel_id', 'room_id', 'storage_key']).orderBy('position').orderBy('id');
  if ('hotelId' in owner) query = query.where('hotel_id', '=', owner.hotelId);
  else if (owner.roomIds.length) query = query.where('room_id', 'in', owner.roomIds);
  else return [];
  const rows = await query.execute();
  return rows.map((row) => ({ id: row.id, roomId: row.room_id, url: fileUrl(row.storage_key) }));
}

export async function hotelScore(db: Db, hotelId: number) {
  const row = await db
    .selectFrom('reviews')
    .select((eb) => [eb.fn.avg<number | null>('stars').as('score'), eb.fn.countAll<number>().as('count')])
    .where('hotel_id', '=', hotelId)
    .executeTakeFirstOrThrow();
  return { score: row.score === null ? null : Math.round(Number(row.score) * 100) / 100, reviewsCount: Number(row.count) };
}

export interface RoomSearch {
  hotelId: number;
  checkIn?: string;
  checkOut?: string;
  guests: number;
  category?: string;
  excludeBookingId?: number | null;
  includeInactive?: boolean;
}

/** The rooms of a hotel that fit the guests; with dates, only the free ones, with the price of the stay. */
export async function searchRooms(db: Db, search: RoomSearch) {
  const { hotelId, checkIn, checkOut, guests, category, excludeBookingId = null } = search;
  let query = db
    .selectFrom('rooms as r')
    .selectAll('r')
    .where('r.hotel_id', '=', hotelId)
    .where('r.capacity', '>=', guests)
    .orderBy('r.price_per_night')
    .orderBy('r.number');
  if (!search.includeInactive) query = query.where('r.active', '=', true);
  if (category) query = query.where('r.category', '=', category);
  if (checkIn && checkOut) query = query.where(roomIsFree(checkIn, checkOut, excludeBookingId));
  const rooms = await query.execute();
  const photos = await photosOf(db, { roomIds: rooms.map((room) => room.id) });
  const nights = checkIn && checkOut ? daysBetween(checkIn, checkOut) : null;
  return rooms.map((room) =>
    presentRoom(
      room,
      photos.filter((photo) => photo.roomId === room.id),
      nights,
    ),
  );
}

export function presentRoom(room: Room, photos: { id: number; url: string }[], nights: number | null) {
  return {
    id: room.id,
    hotelId: room.hotel_id,
    number: room.number,
    name: room.name,
    category: room.category,
    capacity: room.capacity,
    pricePerNight: room.price_per_night,
    area: room.area,
    beds: room.beds,
    description: room.description,
    amenities: room.amenities,
    active: room.active,
    photos: photos.map(({ id, url }) => ({ id, url })),
    nights,
    stayPrice: nights === null ? null : nights * room.price_per_night,
  };
}

export type RoomCard = ReturnType<typeof presentRoom>;
