import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { Guests, IdParams, IsoDate, Page } from '../../core/schemas.ts';
import { invalid, notFound } from '../../core/errors.ts';
import { daysBetween, isIsoDate, todayIn } from '../../core/dates.ts';
import { PRODUCT_CONFIG } from '../../core/product.ts';
import { stayProblems } from '../bookings/stay.ts';
import { hotelScore, photosOf, searchHotels, searchRooms } from './queries.ts';

const HotelListQuery = Type.Object({
  q: Type.Optional(Type.String({ maxLength: 100 })),
  checkIn: Type.Optional(IsoDate),
  checkOut: Type.Optional(IsoDate),
  guests: Type.Optional(Guests),
  priceMin: Type.Optional(Type.Integer({ minimum: 0 })),
  priceMax: Type.Optional(Type.Integer({ minimum: 0 })),
  amenities: Type.Optional(Type.String({ maxLength: 500 })),
  sort: Type.Optional(Type.Union([Type.Literal('popularity'), Type.Literal('price_asc'), Type.Literal('price_desc')])),
  page: Type.Optional(Page),
});

const RoomListQuery = Type.Object({
  checkIn: Type.Optional(IsoDate),
  checkOut: Type.Optional(IsoDate),
  guests: Type.Optional(Guests),
  rooms: Type.Optional(Type.Integer({ minimum: 1, maximum: 10 })),
  category: Type.Optional(Type.String({ maxLength: 40 })),
  excludeBookingId: Type.Optional(Type.Integer({ minimum: 1 })),
});

/** Checks the dates of a search: both or none, in order, within the stay length. */
function searchDates(checkIn?: string, checkOut?: string) {
  if (!checkIn && !checkOut) return {};
  if (!checkIn || !isIsoDate(checkIn)) throw invalid({ checkIn: 'Вкажіть дату заїзду' });
  if (!checkOut || !isIsoDate(checkOut)) throw invalid({ checkOut: 'Вкажіть дату виїзду' });
  const nights = daysBetween(checkIn, checkOut);
  if (nights < 1) throw invalid({ checkOut: 'Дата виїзду має бути пізніше дати заїзду' });
  if (nights > PRODUCT_CONFIG.domain.stay.maxNights) {
    throw invalid({ checkOut: `Проживання триває не більше ${PRODUCT_CONFIG.domain.stay.maxNights} ночей` });
  }
  return { checkIn, checkOut };
}

export const catalogRoutes: FastifyPluginAsyncTypebox = async (app) => {
  const { db, clock } = app.deps;

  app.get('/hotels', { schema: { querystring: HotelListQuery } }, async (request) => {
    const query = request.query;
    const pageSize = PRODUCT_CONFIG.domain.pages.hotels;
    const page = query.page ?? 1;
    const known = new Set(PRODUCT_CONFIG.catalog.amenities.map((amenity) => amenity.code));
    const amenities = (query.amenities ?? '').split(',').filter((code) => known.has(code));
    if (query.priceMin !== undefined && query.priceMax !== undefined && query.priceMin > query.priceMax) {
      throw invalid({ priceMax: 'Максимальна ціна має бути не меншою за мінімальну' });
    }
    const result = await searchHotels(db, {
      q: query.q,
      ...searchDates(query.checkIn, query.checkOut),
      guests: query.guests ?? 1,
      priceMin: query.priceMin,
      priceMax: query.priceMax,
      amenities,
      sort: query.sort ?? 'popularity',
      limit: pageSize,
      offset: (page - 1) * pageSize,
      now: clock(),
    });
    return { ...result, page, pageSize };
  });

  app.get('/hotels/popular', async () => {
    const { items } = await searchHotels(db, {
      guests: 1,
      amenities: [],
      sort: 'popularity',
      limit: PRODUCT_CONFIG.domain.home.popularHotels,
      offset: 0,
      now: clock(),
    });
    return items;
  });

  app.get('/cities', async () => {
    const rows = await db.selectFrom('hotels').select('city').distinct().orderBy('city').execute();
    return rows.map((row) => row.city);
  });

  /** Every hotel by city and name: for the selects of moving a booking and of staff accounts. */
  app.get('/hotels/options', async () =>
    db.selectFrom('hotels').select(['id', 'name', 'city']).orderBy('city').orderBy('name').execute(),
  );

  app.get('/hotels/:id', { schema: { params: IdParams } }, async (request) => {
    const hotel = await db.selectFrom('hotels').selectAll().where('id', '=', request.params.id).executeTakeFirst();
    if (!hotel) throw notFound('Готель не знайдено');
    const [photos, score, reviews, prices] = await Promise.all([
      photosOf(db, { hotelId: hotel.id }),
      hotelScore(db, hotel.id),
      db
        .selectFrom('reviews')
        .innerJoin('users', 'users.id', 'reviews.customer_id')
        .select(['reviews.id', 'reviews.stars', 'reviews.comment', 'reviews.created_at', 'users.first_name'])
        .where('reviews.hotel_id', '=', hotel.id)
        .orderBy('reviews.created_at', 'desc')
        .limit(20)
        .execute(),
      db
        .selectFrom('rooms')
        .select((eb) => [eb.fn.min<number>('price_per_night').as('price_from'), eb.fn.max<number>('capacity').as('max_guests')])
        .where('hotel_id', '=', hotel.id)
        .where('active', '=', true)
        .executeTakeFirstOrThrow(),
    ]);
    return {
      id: hotel.id,
      name: hotel.name,
      city: hotel.city,
      address: hotel.address,
      timeZone: hotel.time_zone,
      today: todayIn(hotel.time_zone, clock()),
      description: hotel.description,
      amenities: hotel.amenities,
      checkInTime: hotel.check_in_time.slice(0, 5),
      checkOutTime: hotel.check_out_time.slice(0, 5),
      photos: photos.map(({ id, url }) => ({ id, url })),
      photoUrl: photos[0]?.url ?? null,
      priceFrom: prices.price_from,
      maxGuests: prices.max_guests,
      ...score,
      reviews: reviews.map((review) => ({
        id: review.id,
        stars: review.stars,
        comment: review.comment,
        author: review.first_name,
        createdAt: review.created_at.toISOString(),
      })),
    };
  });

  app.get('/hotels/:id/rooms', { schema: { params: IdParams, querystring: RoomListQuery } }, async (request) => {
    const hotel = await db.selectFrom('hotels').selectAll().where('id', '=', request.params.id).executeTakeFirst();
    if (!hotel) throw notFound('Готель не знайдено');
    const { checkIn, checkOut, guests = 1, rooms = 1, category, excludeBookingId } = request.query;
    const dates = searchDates(checkIn, checkOut);
    if (dates.checkIn && dates.checkOut) {
      const problems = stayProblems(dates.checkIn, dates.checkOut, todayIn(hotel.time_zone, clock()), {
        allowPastCheckIn: excludeBookingId !== undefined,
      });
      if (problems) throw invalid(problems);
    }
    // A booking's own nights do not make its room busy for itself: only its owner or its hotel's desk may ask.
    let ownBooking: number | null = null;
    if (excludeBookingId !== undefined && request.user) {
      const booking = await db
        .selectFrom('bookings')
        .select(['id', 'customer_id', 'hotel_id'])
        .where('id', '=', excludeBookingId)
        .executeTakeFirst();
      const user = request.user;
      if (booking && (booking.customer_id === user.id || (user.role === 'receptionist' && booking.hotel_id === user.hotel_id))) {
        ownBooking = booking.id;
      }
    }
    return searchRooms(db, {
      hotelId: hotel.id,
      ...dates,
      guests: Math.ceil(guests / rooms),
      category,
      excludeBookingId: ownBooking,
    });
  });
};
