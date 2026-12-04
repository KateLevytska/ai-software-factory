// B-11 AC-1: GET /hotels/{hotelId} — the public page of a hotel, without a session.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import type { HotelDetails } from '../../../src/features/hotels/schemas.ts';
import { testApp } from '../../support/app.ts';
import {
  buildStay,
  insertBooking,
  insertHotel,
  insertPhoto,
  insertReview,
  insertRoom,
  insertUser,
  openTestDb,
} from '../../support/db.ts';
import { getHotelPage } from '../../support/stays.ts';

/** A hotel with a customer, a room and a completed booking to review. */
async function insertReviewedHotel(
  db: ReturnType<typeof openTestDb>,
  reviews: Array<{ rating: number | null; comment?: string }>
): Promise<string> {
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id);
  const customer = await insertUser(db);
  for (const [index, review] of reviews.entries()) {
    const booking = await insertBooking(
      db,
      { room, customer },
      {
        stay: buildStay(`2027-0${index + 1}-10`, `2027-0${index + 1}-12`),
        status: StoredBookingStatus.Confirmed,
      }
    );
    await insertReview(db, {
      booking_id: booking.id,
      rating: review.rating,
      comment: review.comment ?? null,
    });
  }
  return hotel.id;
}

describe('the hotel page', () => {
  it('B-11 AC-1: a visitor gets the details, the photos in order, the map link with its point and the categories of its own rooms @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db, {
      amenities: ['wifi', 'pool'],
      check_in_time: '15:30',
      map_link: 'https://maps.example.test/lviv',
      latitude: 49.8397,
      longitude: 24.0297,
    });
    const second = await insertPhoto(db, { hotel_id: hotel.id, position: 1 });
    const first = await insertPhoto(db, { hotel_id: hotel.id, position: 0 });
    await insertRoom(db, hotel.id, { category: 'SUITE' });
    await insertRoom(db, hotel.id, { category: 'SINGLE' });
    await insertRoom(db, hotel.id, { category: 'SINGLE' });
    const deleted = await insertRoom(db, hotel.id, { category: 'DOUBLE' });
    await db
      .updateTable('rooms')
      .set({ deleted_at: new Date() })
      .where('id', '=', deleted.id)
      .execute();
    const other = await insertHotel(db);
    await insertRoom(db, other.id, { category: 'DOUBLE' });

    const response = await getHotelPage(app, hotel.id);

    expect(response.statusCode).toBe(200);
    const page = response.json<HotelDetails>();
    expect(page).toMatchObject({
      id: hotel.id,
      name: hotel.name,
      city: 'Lviv',
      country: 'Ukraine',
      stars: 4,
      description: hotel.description,
      amenities: ['wifi', 'pool'],
      timeZone: 'Europe/Kyiv',
      checkInTime: '15:30',
      mapLink: 'https://maps.example.test/lviv',
      location: { latitude: 49.8397, longitude: 24.0297 },
      categories: ['SINGLE', 'SUITE'],
      score: null,
      reviewCount: null,
    });
    expect(page.photos.map(photo => photo.id)).toEqual([first.id, second.id]);
    expect(page.photos[0]?.large).toContain(first.id);
  });

  it('B-11 AC-1: a hotel without a room or a photo has empty lists and no score @BKG-REV-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());

    const page = (await getHotelPage(app, hotel.id)).json<HotelDetails>();

    expect(page).toMatchObject({ photos: [], categories: [], score: null, reviewCount: null });
  });

  it('B-11 AC-1: the score is the mean of the ratings with one decimal, counted with those who gave one @BKG-REV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotelId = await insertReviewedHotel(db, [
      { rating: 5 },
      { rating: 4 },
      { rating: null, comment: 'Quiet.' },
    ]);
    const thirds = await insertReviewedHotel(db, [{ rating: 5 }, { rating: 4 }, { rating: 4 }]);

    const page = (await getHotelPage(app, hotelId)).json<HotelDetails>();
    const rounded = (await getHotelPage(app, thirds)).json<HotelDetails>();

    expect(page).toMatchObject({ score: 4.5, reviewCount: 2 });
    expect(rounded).toMatchObject({ score: 4.3, reviewCount: 3 });
    expect(page.score).toBeGreaterThanOrEqual(PRODUCT_CONFIG.fields.ratingMin);
    expect(page.score).toBeLessThanOrEqual(PRODUCT_CONFIG.fields.ratingMax);
  });

  it('B-11 AC-1: a hotel whose only review has no rating has no score @BKG-REV-001', async () => {
    const app = await testApp();
    const hotelId = await insertReviewedHotel(openTestDb(), [{ rating: null, comment: 'Nice.' }]);

    const page = (await getHotelPage(app, hotelId)).json<HotelDetails>();

    expect(page).toMatchObject({ score: null, reviewCount: null });
  });

  it('B-11 AC-1: an unknown, a malformed and a deleted hotel are 404 @BKG-RES-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const deleted = await insertHotel(db, { deleted_at: new Date() });

    for (const id of [randomUUID(), 'not-an-id', deleted.id]) {
      const response = await getHotelPage(app, id);
      expect(response.statusCode).toBe(404);
      expect(response.json<{ title: string }>().title).toBe('NotFound');
    }
  });
});
