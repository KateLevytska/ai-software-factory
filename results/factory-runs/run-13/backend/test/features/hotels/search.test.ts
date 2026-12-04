// B-12 AC-1 … AC-6: GET /hotels — the hotels that can be booked, searched, filtered, sorted and paged.
// "Today" of the tests is TODAY (2027-03-01) and "now" noon of it; every test searches its own city.
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import type { HotelCardPage } from '../../../src/features/hotels/schemas.ts';
import { readProblem, readProblemFields, testApp, TODAY } from '../../support/app.ts';
import {
  createCity,
  insertBookingOfRoom,
  listHotelIds,
  readHotelPage,
  searchHotels,
} from '../../support/catalog.ts';
import {
  insertHotel,
  insertPhoto,
  insertReview,
  insertRoom,
  openTestDb,
} from '../../support/db.ts';
import { addDays, setNow } from '../../support/stays.ts';

const { pages, stay } = PRODUCT_CONFIG.domain;
const { currency } = PRODUCT_CONFIG.identity;
const NOW = new Date(`${TODAY}T12:00:00Z`);
const DAY_MS = 86_400_000;
/** The stay of the first booking `insertBookingOfRoom` makes. */
const BOOKED = { checkIn: '2027-04-01', checkOut: '2027-04-03' };

describe('the list of hotels that can be booked', () => {
  it('B-12 AC-1: a visitor gets a page of the configured size with the total; a hotel without a room is not listed @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const hotels = [];
    for (let index = 0; index < pages.hotels + 2; index++) {
      const hotel = await insertHotel(db, {
        city,
        name: `QA Hotel ${String(index).padStart(2, '0')}`,
      });
      await insertRoom(db, hotel.id);
      hotels.push(hotel);
    }
    await insertHotel(db, { city, name: 'QA Hotel without rooms' });
    const withDeletedRoom = await insertHotel(db, { city, name: 'QA Hotel with a deleted room' });
    await insertRoom(db, withDeletedRoom.id, { deleted_at: NOW });

    const first = await readHotelPage(app, { city });
    const second = await readHotelPage(app, { city, page: '1' });
    const unscoped = await readHotelPage(app, {});

    expect(first).toMatchObject({ total: pages.hotels + 2, page: 0, size: pages.hotels });
    expect(first.items.map(card => card.id)).toEqual(
      hotels.slice(0, pages.hotels).map(hotel => hotel.id)
    );
    expect(second.items.map(card => card.id)).toEqual(
      hotels.slice(pages.hotels).map(hotel => hotel.id)
    );
    expect(unscoped.size).toBe(pages.hotels);
    expect(unscoped.items.length).toBeLessThanOrEqual(pages.hotels);
  });

  it('B-12 AC-1: a deleted hotel is not listed and the size asked for is the size answered @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const live = await insertHotel(db, { city });
    await insertRoom(db, live.id);
    const deleted = await insertHotel(db, { city, deleted_at: NOW });
    await insertRoom(db, deleted.id);

    const page = await readHotelPage(app, { city, size: '1' });

    expect(page).toMatchObject({ total: 1, size: 1 });
    expect(page.items.map(card => card.id)).toEqual([live.id]);
  });
});

describe('the stay and the guests', () => {
  it('B-12 AC-2: with a stay and guests only a hotel with a free room that holds the guests is listed, from the cheapest such room @BKG-INV-001 @BKG-INV-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const free = await insertHotel(db, { city });
    await insertRoom(db, free.id, { capacity: 2, price_per_night: '120.00' });
    await insertRoom(db, free.id, { capacity: 1, price_per_night: '40.00' });
    const bookedCheap = await insertRoom(db, free.id, { capacity: 3, price_per_night: '60.00' });
    await insertBookingOfRoom(db, bookedCheap, { index: 0 });
    const booked = await insertHotel(db, { city });
    await insertBookingOfRoom(db, await insertRoom(db, booked.id), { index: 0 });
    const small = await insertHotel(db, { city });
    await insertRoom(db, small.id, { capacity: 1 });

    const page = await readHotelPage(app, { city, ...BOOKED, guests: '2' });

    expect(page.total).toBe(1);
    expect(page.items.map(card => card.id)).toEqual([free.id]);
    expect(page.items[0]?.priceFrom).toEqual({ amount: 120, currency });
  });

  it('B-12 AC-2: a booking that ends on the check-in day or starts on the check-out day, and a cancelled or a rejected one, do not block the stay @BKG-INV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const touching = await insertHotel(db, { city });
    const touchingRoom = await insertRoom(db, touching.id);
    await insertBookingOfRoom(db, touchingRoom, { index: 0 });
    await insertBookingOfRoom(db, touchingRoom, { index: 1 });
    const turnedDown = await insertHotel(db, { city });
    const turnedDownRoom = await insertRoom(db, turnedDown.id);
    await insertBookingOfRoom(db, turnedDownRoom, {
      index: 0,
      status: StoredBookingStatus.Cancelled,
    });
    await insertBookingOfRoom(db, turnedDownRoom, {
      index: 0,
      status: StoredBookingStatus.Rejected,
    });
    const requested = await insertHotel(db, { city });
    await insertBookingOfRoom(db, await insertRoom(db, requested.id), { index: 1 });

    const ids = await listHotelIds(app, { city, checkIn: '2027-04-03', checkOut: '2027-04-05' });
    const blocked = await listHotelIds(app, {
      city,
      checkIn: '2027-04-05',
      checkOut: '2027-04-06',
    });

    expect(ids.sort()).toEqual([touching.id, turnedDown.id, requested.id].sort());
    expect(blocked).toEqual([turnedDown.id]);
  });

  it('B-12 AC-2: a requested, a call-needed and a confirmed booking each hold the stay @BKG-INV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const free = await insertHotel(db, { city });
    await insertRoom(db, free.id);
    for (const status of [
      StoredBookingStatus.Requested,
      StoredBookingStatus.NeedsCall,
      StoredBookingStatus.Confirmed,
    ]) {
      const hotel = await insertHotel(db, { city });
      await insertBookingOfRoom(db, await insertRoom(db, hotel.id), { index: 0, status });
    }

    const ids = await listHotelIds(app, { city, ...BOOKED });

    expect(ids).toEqual([free.id]);
  });

  it('B-12 AC-2: without dates a hotel is listed when a room holds the guests, from the cheapest such room @BKG-INV-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const roomy = await insertHotel(db, { city });
    await insertRoom(db, roomy.id, { capacity: 4, price_per_night: '200.00' });
    await insertRoom(db, roomy.id, { capacity: 3, price_per_night: '150.00' });
    await insertRoom(db, roomy.id, { capacity: 2, price_per_night: '30.00' });
    const tight = await insertHotel(db, { city });
    await insertRoom(db, tight.id, { capacity: 2 });

    const three = await readHotelPage(app, { city, guests: '3' });
    const anyone = await readHotelPage(app, { city });
    const nobody = await readHotelPage(app, { city, guests: String(stay.guestsMax) });

    expect(three.items.map(card => card.id)).toEqual([roomy.id]);
    expect(three.items[0]?.priceFrom.amount).toBe(150);
    expect(anyone.total).toBe(2);
    expect(nobody.total).toBe(0);
  });

  it('B-12 AC-2: a stay without guests lists the hotels with a free room of any size @BKG-INV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const free = await insertHotel(db, { city });
    await insertRoom(db, free.id, { capacity: 1 });
    const booked = await insertHotel(db, { city });
    await insertBookingOfRoom(db, await insertRoom(db, booked.id), { index: 0 });

    const ids = await listHotelIds(app, { city, ...BOOKED });

    expect(ids).toEqual([free.id]);
  });
});

describe('the narrowing filters', () => {
  it('B-12 AC-3: a city or one hotel narrows the list; both together are a 422 at hotelId @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const first = await insertHotel(db, { city });
    const second = await insertHotel(db, { city });
    await insertRoom(db, first.id);
    await insertRoom(db, second.id);
    const otherCity = await insertHotel(db, { city: createCity() });
    await insertRoom(db, otherCity.id);

    const inCity = await listHotelIds(app, { city });
    const one = await listHotelIds(app, { hotelId: second.id });
    const both = await searchHotels(app, { city, hotelId: second.id });
    const malformed = await searchHotels(app, { hotelId: 'not-an-id' });

    expect(inCity.sort()).toEqual([first.id, second.id].sort());
    expect(one).toEqual([second.id]);
    expect(both.statusCode).toBe(422);
    expect(readProblemFields(both)).toEqual(['hotelId']);
    expect(malformed.statusCode).toBe(422);
    expect(readProblemFields(malformed)).toEqual(['hotelId']);
  });

  it('B-12 AC-3: the price range filters the price from, ends included @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const prices = { cheap: '50.00', middle: '100.50', dear: '300.00' };
    const ids: Record<string, string> = {};
    for (const [name, price] of Object.entries(prices)) {
      const hotel = await insertHotel(db, { city });
      await insertRoom(db, hotel.id, { price_per_night: price });
      await insertRoom(db, hotel.id, { price_per_night: '900.00' });
      ids[name] = hotel.id;
    }

    const between = await listHotelIds(app, { city, priceFrom: '50', priceTo: '100.5' });
    const above = await listHotelIds(app, { city, priceFrom: '100.51' });
    const below = await listHotelIds(app, { city, priceTo: '99.99' });

    expect(between.sort()).toEqual([ids['cheap'], ids['middle']].sort());
    expect(above).toEqual([ids['dear']]);
    expect(below).toEqual([ids['cheap']]);
  });

  it('B-12 AC-3: several amenities list only the hotels that have all of them @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const all = await insertHotel(db, { city, amenities: ['wifi', 'parking', 'pool'] });
    const two = await insertHotel(db, { city, amenities: ['parking', 'wifi'] });
    const one = await insertHotel(db, { city, amenities: ['wifi'] });
    const none = await insertHotel(db, { city });
    for (const hotel of [all, two, one, none]) await insertRoom(db, hotel.id);

    const both = await listHotelIds(app, { city, amenities: ['wifi', 'parking'] });
    const single = await listHotelIds(app, { city, amenities: 'wifi' });
    const unknown = await searchHotels(app, { city, amenities: ['wifi', 'sauna'] });

    expect(both.sort()).toEqual([all.id, two.id].sort());
    expect(single.sort()).toEqual([all.id, two.id, one.id].sort());
    expect(unknown.statusCode).toBe(422);
  });
});

describe('the sort', () => {
  it('B-12 AC-4: by default the most popular hotel comes first; bookings of 30 days, not rejected or cancelled, count; ties go by name, then id @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const busiest = await insertHotel(db, { city, name: 'QA Hotel D busiest' });
    const tiedFirst = await insertHotel(db, { city, name: 'QA Hotel B tied' });
    const tiedSecond = await insertHotel(db, { city, name: 'QA Hotel C tied' });
    const quiet = await insertHotel(db, { city, name: 'QA Hotel A quiet' });
    const rooms = [];
    for (const hotel of [busiest, tiedFirst, tiedSecond, quiet]) {
      rooms.push(await insertRoom(db, hotel.id));
    }
    const [busiestRoom, tiedFirstRoom, tiedSecondRoom, quietRoom] = rooms;
    if (!busiestRoom || !tiedFirstRoom || !tiedSecondRoom || !quietRoom)
      throw new Error('no rooms');
    const aWhileAgo = new Date(NOW.getTime() - 20 * DAY_MS);
    for (const index of [0, 1, 2])
      await insertBookingOfRoom(db, busiestRoom, { index, createdAt: aWhileAgo });
    await insertBookingOfRoom(db, tiedFirstRoom, { index: 0, createdAt: NOW });
    await insertBookingOfRoom(db, tiedSecondRoom, { index: 0, createdAt: aWhileAgo });
    // None of these is a booking of the quiet hotel's popularity: turned down, too old, the very edge, or not yet made.
    const turnedDown = [StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled];
    for (const [index, status] of turnedDown.entries())
      await insertBookingOfRoom(db, quietRoom, { index, status, createdAt: NOW });
    const edge = new Date(NOW.getTime() - 30 * DAY_MS);
    await insertBookingOfRoom(db, quietRoom, { index: 2, createdAt: edge });
    await insertBookingOfRoom(db, quietRoom, { index: 3, createdAt: new Date(NOW.getTime() + 1) });

    const byDefault = await listHotelIds(app, { city });
    const stated = await listHotelIds(app, { city, sort: 'popularity,desc' });

    const expected = [busiest.id, tiedFirst.id, tiedSecond.id, quiet.id];
    expect(byDefault).toEqual(expected);
    expect(stated).toEqual(expected);
  });

  it('B-12 AC-4: a booking made just inside the 30 days counts @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const named = await insertHotel(db, { city, name: 'QA Hotel A by name' });
    const popular = await insertHotel(db, { city, name: 'QA Hotel B popular' });
    await insertRoom(db, named.id);
    const room = await insertRoom(db, popular.id);
    await insertBookingOfRoom(db, room, {
      index: 0,
      createdAt: new Date(NOW.getTime() - 30 * DAY_MS + 1),
    });

    const ids = await listHotelIds(app, { city });

    expect(ids).toEqual([popular.id, named.id]);
  });

  it('B-12 AC-4: by price up or down, ties by name, then id; the hotels are ordered by their price from @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const cheapB = await insertHotel(db, { city, name: 'QA Hotel B' });
    const cheapA = await insertHotel(db, { city, name: 'QA Hotel A' });
    const dear = await insertHotel(db, { city, name: 'QA Hotel C' });
    await insertRoom(db, cheapB.id, { price_per_night: '50.00' });
    await insertRoom(db, cheapB.id, { price_per_night: '500.00' });
    await insertRoom(db, cheapA.id, { price_per_night: '50.00' });
    await insertRoom(db, dear.id, { price_per_night: '80.00' });

    const up = await readHotelPage(app, { city, sort: 'price,asc' });
    const down = await readHotelPage(app, { city, sort: 'price,desc' });

    expect(up.items.map(card => card.id)).toEqual([cheapA.id, cheapB.id, dear.id]);
    expect(up.items.map(card => card.priceFrom.amount)).toEqual([50, 50, 80]);
    expect(down.items.map(card => card.id)).toEqual([dear.id, cheapA.id, cheapB.id]);
  });
});

describe('the card', () => {
  it('B-12 AC-5: a card has the cover, the place, the stars, two amenities, the price from and no score without a review @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const hotel = await insertHotel(db, {
      city,
      country: 'Ukraine',
      stars: 5,
      amenities: ['pool', 'wifi', 'spa'],
    });
    await insertRoom(db, hotel.id, { price_per_night: '75.50' });
    const second = await insertPhoto(db, { hotel_id: hotel.id, position: 1 });
    const cover = await insertPhoto(db, { hotel_id: hotel.id, position: 0 });
    const bare = await insertHotel(db, { city, name: 'QA Hotel zzz bare' });
    await insertRoom(db, bare.id);

    const page = await readHotelPage(app, { city, sort: 'price,asc' });

    const card = page.items.find(found => found.id === hotel.id);
    expect(card).toEqual({
      id: hotel.id,
      name: hotel.name,
      city,
      country: 'Ukraine',
      stars: 5,
      photo: {
        id: cover.id,
        small: `/photos/${cover.id}/small`,
        medium: `/photos/${cover.id}/medium`,
        large: `/photos/${cover.id}/large`,
      },
      amenities: ['pool', 'wifi'],
      priceFrom: { amount: 75.5, currency },
      score: null,
      reviewCount: null,
    });
    expect(second.id).not.toBe(cover.id);
    const bareCard = page.items.find(found => found.id === bare.id);
    expect(bareCard).not.toHaveProperty('photo');
    expect(bareCard?.amenities).toEqual([]);
  });

  it('B-12 AC-5: the score is the mean of the ratings with one decimal and the count is of the ratings @BKG-RES-002', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    const rated = await insertHotel(db, { city, name: 'QA Hotel rated' });
    const commented = await insertHotel(db, { city, name: 'QA Hotel commented only' });
    const ratedRoom = await insertRoom(db, rated.id);
    const commentedRoom = await insertRoom(db, commented.id);
    const ratings = [5, 4, null];
    for (const [index, rating] of ratings.entries()) {
      const booking = await insertBookingOfRoom(db, ratedRoom, { index });
      await insertReview(db, { booking_id: booking.id, rating, comment: rating ? null : 'Fine.' });
    }
    const booking = await insertBookingOfRoom(db, commentedRoom, { index: 0 });
    await insertReview(db, { booking_id: booking.id, rating: null, comment: 'Fine.' });

    const page = await readHotelPage(app, { city });

    const byId = Object.fromEntries(page.items.map(card => [card.id, card]));
    expect(byId[rated.id]).toMatchObject({ score: 4.5, reviewCount: 2 });
    expect(byId[commented.id]).toMatchObject({ score: null, reviewCount: null });
  });
});

describe('what the search refuses', () => {
  it('B-12 AC-6: a stay outside the booking window or longer than the product books is a 422 at its field @BKG-INV-003', async () => {
    const app = await testApp();
    const db = openTestDb();
    const city = createCity();
    await insertRoom(db, (await insertHotel(db, { city })).id);
    const cases: Array<[string, Record<string, string>, string]> = [
      ['the past', { checkIn: addDays(TODAY, -1), checkOut: addDays(TODAY, 2) }, 'checkIn'],
      [
        'beyond the window',
        {
          checkIn: addDays(TODAY, stay.windowDays + 1),
          checkOut: addDays(TODAY, stay.windowDays + 3),
        },
        'checkIn',
      ],
      ['no night', { checkIn: addDays(TODAY, 3), checkOut: addDays(TODAY, 3) }, 'checkOut'],
      [
        'a check-out before',
        { checkIn: addDays(TODAY, 3), checkOut: addDays(TODAY, 2) },
        'checkOut',
      ],
      [
        'too long',
        { checkIn: addDays(TODAY, 3), checkOut: addDays(TODAY, 4 + stay.maxNights) },
        'checkOut',
      ],
    ];

    for (const [name, dates, field] of cases) {
      const response = await searchHotels(app, { city, ...dates });
      expect(response.statusCode, name).toBe(422);
      expect(readProblemFields(response), name).toEqual([field]);
      expect(readProblem(response).rule, name).toBe(RuleId.BkgInv003);
    }
    const lastDay = await searchHotels(app, {
      city,
      checkIn: addDays(TODAY, stay.windowDays),
      checkOut: addDays(TODAY, stay.windowDays + stay.maxNights),
    });
    expect(lastDay.statusCode).toBe(200);
  });

  it('B-12 AC-6: one date without the other names the missing one @BKG-INV-003', async () => {
    const app = await testApp();

    const onlyIn = await searchHotels(app, { checkIn: addDays(TODAY, 3) });
    const onlyOut = await searchHotels(app, { checkOut: addDays(TODAY, 3) });

    expect(onlyIn.statusCode).toBe(422);
    expect(readProblemFields(onlyIn)).toEqual(['checkOut']);
    expect(onlyOut.statusCode).toBe(422);
    expect(readProblemFields(onlyOut)).toEqual(['checkIn']);
  });

  it('B-12 AC-6: a day that is past in one hotel zone only leaves that hotel out, and is a 422 when it is past in every zone @BKG-INV-004', async () => {
    const app = await testApp();
    const db = openTestDb();
    await setNow(app, '2027-03-01T23:00:00Z');
    const city = createCity();
    const behind = await insertHotel(db, { city, time_zone: 'Pacific/Pago_Pago' });
    const ahead = await insertHotel(db, { city, time_zone: 'Europe/Kyiv' });
    await insertRoom(db, behind.id);
    await insertRoom(db, ahead.id);
    const aloneCity = createCity();
    await insertRoom(db, (await insertHotel(db, { city: aloneCity, time_zone: 'Europe/Kyiv' })).id);
    const stayInQuestion = { checkIn: '2027-03-01', checkOut: '2027-03-03' };

    const both = await listHotelIds(app, { city, ...stayInQuestion });
    const alone = await searchHotels(app, { city: aloneCity, ...stayInQuestion });

    expect(both).toEqual([behind.id]);
    expect(alone.statusCode).toBe(422);
    expect(readProblemFields(alone)).toEqual(['checkIn']);
  });

  it('B-12 AC-6: guests, size, page, sort, price and an unknown parameter are refused naming the field @BKG-RES-002', async () => {
    const app = await testApp();
    const cases: Array<[string, Record<string, string>, string]> = [
      ['no guests', { guests: '0' }, 'guests'],
      ['too many guests', { guests: String(stay.guestsMax + 1) }, 'guests'],
      ['a size of 0', { size: '0' }, 'size'],
      ['a size above 50', { size: '51' }, 'size'],
      ['a page below 0', { page: '-1' }, 'page'],
      ['a page beyond the column', { page: '2147483648' }, 'page'],
      ['a sort outside the list', { sort: 'rating,asc' }, 'sort'],
      ['a sort of another spelling', { sort: 'PRICE,ASC' }, 'sort'],
      ['a reversed price range', { priceFrom: '200', priceTo: '100' }, 'priceTo'],
      ['a negative price', { priceFrom: '-1' }, 'priceFrom'],
      ['a price no column holds', { priceTo: '1e300' }, 'priceTo'],
      ['an unknown parameter', { stars: '4' }, 'stars'],
      ['another spelling of a parameter', { CITY: 'Lviv' }, 'CITY'],
    ];

    for (const [name, query, field] of cases) {
      const response = await searchHotels(app, query);
      expect(response.statusCode, name).toBe(422);
      expect(readProblemFields(response), name).toEqual([field]);
    }
  });

  it('B-12 AC-6: the sizes at the limits are accepted @BKG-RES-002', async () => {
    const app = await testApp();

    const smallest = await readHotelPage(app, { size: '1' });
    const largest = await readHotelPage(app, { size: '50', guests: String(stay.guestsMax) });

    expect(smallest.size).toBe(1);
    expect(largest.size).toBe(50);
    expect(largest.items.length).toBeLessThanOrEqual(50);
  });
});

describe('the answer is public', () => {
  it('B-12 AC-1: the search needs no session and a bad token is not asked for @BKG-RES-002', async () => {
    const app = await testApp();

    const response = await app.inject({ method: 'GET', url: '/hotels', query: { size: '1' } });

    expect(response.statusCode).toBe(200);
    expect(response.json<HotelCardPage>().items.length).toBeLessThanOrEqual(1);
  });
});
