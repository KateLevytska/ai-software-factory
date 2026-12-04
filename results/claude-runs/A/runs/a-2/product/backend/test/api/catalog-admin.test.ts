import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PNG,
  adminToken,
  call,
  createHotel,
  createReceptionist,
  createRoom,
  createTestContext,
  registerCustomer,
  stayDates,
  type TestContext,
} from '../helpers.ts';
import { PRODUCT_CONFIG } from '../../src/core/product.ts';

let ctx: TestContext;
let admin: string;
let kyiv: number;
let lviv: number;
let kyivRoom: number;

beforeAll(async () => {
  ctx = await createTestContext();
  admin = await adminToken(ctx);
  kyiv = (await createHotel(ctx, admin, { name: 'Дніпро Плаза', city: 'Київ', amenities: ['wifi', 'pool'] })).id;
  lviv = (await createHotel(ctx, admin, { name: 'Ратуша', city: 'Львів', amenities: ['wifi'] })).id;
  kyivRoom = (await createRoom(ctx, admin, kyiv, { pricePerNight: 3000, capacity: 2 })).id;
  await createRoom(ctx, admin, lviv, { pricePerNight: 1500, capacity: 2 });
  await createRoom(ctx, admin, lviv, { number: '201', category: 'family', pricePerNight: 2500, capacity: 4 });
});
afterAll(async () => {
  await ctx.close();
});

const ids = (response: { json: { items: { id: number }[] } }) => response.json.items.map((item) => item.id);

describe('the hotel list', () => {
  it('shows every hotel with its price from, sorted by price', async () => {
    const response = await call(ctx, 'GET', '/hotels', { query: { sort: 'price_asc' } });
    expect(ids(response)).toEqual([lviv, kyiv]);
    expect(response.json.items[0]).toMatchObject({ name: 'Ратуша', priceFrom: 1500, city: 'Львів' });
    expect(response.json.pageSize).toBe(PRODUCT_CONFIG.domain.pages.hotels);
    expect(ids(await call(ctx, 'GET', '/hotels', { query: { sort: 'price_desc' } }))).toEqual([kyiv, lviv]);
  });

  it('searches by a city or a hotel name, guests, price and amenities', async () => {
    expect(ids(await call(ctx, 'GET', '/hotels', { query: { q: 'льв' } }))).toEqual([lviv]);
    expect(ids(await call(ctx, 'GET', '/hotels', { query: { q: 'плаза' } }))).toEqual([kyiv]);
    const family = await call(ctx, 'GET', '/hotels', { query: { guests: 3 } });
    expect(ids(family)).toEqual([lviv]);
    expect(family.json.items[0].priceFrom).toBe(2500);
    expect(ids(await call(ctx, 'GET', '/hotels', { query: { priceMin: 2000, priceMax: 2800 } }))).toEqual([lviv]);
    expect(ids(await call(ctx, 'GET', '/hotels', { query: { amenities: 'wifi,pool' } }))).toEqual([kyiv]);
  });

  it('with dates, leaves out hotels without a free room', async () => {
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 15, 2);
    await call(ctx, 'POST', '/bookings', { token: customer.token, body: { roomId: kyivRoom, ...dates, guests: 1 } });
    const response = await call(ctx, 'GET', '/hotels', { query: { ...dates, guests: 1 } });
    expect(ids(response)).toEqual([lviv]);
    const bad = await call(ctx, 'GET', '/hotels', { query: { checkIn: dates.checkOut, checkOut: dates.checkIn } });
    expect(bad.status).toBe(422);
  });

  it('lists every hotel by city and name for the selects', async () => {
    const options = await call(ctx, 'GET', '/hotels/options');
    expect(options.json).toEqual(
      expect.arrayContaining([
        { id: kyiv, name: 'Дніпро Плаза', city: 'Київ' },
        { id: lviv, name: expect.any(String), city: 'Львів' },
      ]),
    );
  });

  it('sorts by popularity: the most booked first', async () => {
    const response = await call(ctx, 'GET', '/hotels', { query: { sort: 'popularity' } });
    expect(ids(response)[0]).toBe(kyiv);
    expect((await call(ctx, 'GET', '/hotels/popular')).json[0].id).toBe(kyiv);
  });
});

describe('a hotel page', () => {
  it('shows the hotel and searches its free rooms with the price per night and for the stay', async () => {
    const hotel = await call(ctx, 'GET', `/hotels/${lviv}`);
    expect(hotel.json).toMatchObject({ name: 'Ратуша', timeZone: 'Europe/Kyiv', priceFrom: 1500, score: null, reviewsCount: 0 });
    const dates = stayDates(ctx, 5, 3);
    const rooms = await call(ctx, 'GET', `/hotels/${lviv}/rooms`, { query: { ...dates, guests: 2 } });
    expect(rooms.json.map((room: { pricePerNight: number; stayPrice: number }) => [room.pricePerNight, room.stayPrice])).toEqual([
      [1500, 4500],
      [2500, 7500],
    ]);
    const family = await call(ctx, 'GET', `/hotels/${lviv}/rooms`, { query: { ...dates, category: 'family' } });
    expect(family.json).toHaveLength(1);
    // Four guests in two rooms need rooms for two.
    const split = await call(ctx, 'GET', `/hotels/${lviv}/rooms`, { query: { ...dates, guests: 4, rooms: 2 } });
    expect(split.json).toHaveLength(2);
  });

  it('answers 404 for an unknown hotel', async () => {
    expect((await call(ctx, 'GET', '/hotels/999999')).status).toBe(404);
  });
});

describe('hotels and rooms in the admin area', () => {
  it('creates and edits a hotel, validating the time zone and amenities', async () => {
    const badZone = await call(ctx, 'POST', '/admin/hotels', {
      token: admin,
      body: {
        name: 'X',
        city: 'Y',
        address: 'Z',
        timeZone: 'Mars/Base',
        description: '',
        amenities: [],
        checkInTime: '14:00',
        checkOutTime: '12:00',
      },
    });
    expect(badZone.json.error.fields.timeZone).toBeTruthy();
    const edited = await call(ctx, 'PUT', `/admin/hotels/${lviv}`, {
      token: admin,
      body: {
        name: 'Ратуша Нова',
        city: 'Львів',
        address: 'пл. Ринок, 1',
        timeZone: 'Europe/Kyiv',
        description: 'Опис',
        amenities: ['wifi', 'spa'],
        checkInTime: '15:00',
        checkOutTime: '11:00',
      },
    });
    expect(edited.json).toMatchObject({ name: 'Ратуша Нова', amenities: ['wifi', 'spa'], checkInTime: '15:00' });
  });

  it('adds photos to hotels and rooms through the storage and removes them', async () => {
    const photo = await call(ctx, 'POST', `/admin/hotels/${kyiv}/photos`, {
      token: admin,
      payload: PNG,
      headers: { 'content-type': 'image/png' },
    });
    expect(photo.status).toBe(201);
    expect((await call(ctx, 'GET', `/hotels/${kyiv}`)).json.photos).toEqual([photo.json]);
    const roomPhoto = await call(ctx, 'POST', `/admin/rooms/${kyivRoom}/photos`, {
      token: admin,
      payload: PNG,
      headers: { 'content-type': 'image/png' },
    });
    expect(roomPhoto.status).toBe(201);
    expect((await call(ctx, 'DELETE', `/admin/photos/${photo.json.id}`, { token: admin })).status).toBe(204);
    expect((await ctx.app.inject({ method: 'GET', url: photo.json.url })).statusCode).toBe(404);
  });

  it('refuses a duplicate room number and hides an inactive room from guests', async () => {
    const duplicate = await call(ctx, 'POST', `/admin/hotels/${kyiv}/rooms`, {
      token: admin,
      body: {
        number: '101',
        name: 'Копія',
        category: 'standard',
        capacity: 1,
        pricePerNight: 100,
        area: null,
        beds: '',
        description: '',
        amenities: [],
        active: true,
      },
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.json.error.fields.number).toBeTruthy();
    const room = await createRoom(ctx, admin, kyiv, { number: '777', pricePerNight: 100 });
    await call(ctx, 'PUT', `/admin/rooms/${room.id}`, {
      token: admin,
      body: {
        number: '777',
        name: 'Закритий',
        category: 'standard',
        capacity: 2,
        pricePerNight: 100,
        area: null,
        beds: '',
        description: '',
        amenities: [],
        active: false,
      },
    });
    const rooms = await call(ctx, 'GET', `/hotels/${kyiv}/rooms`);
    expect(rooms.json.map((item: { id: number }) => item.id)).not.toContain(room.id);
  });
});

describe('reports', () => {
  it('count the nights and revenue of confirmed stays by the stay, per hotel and per receptionist, also as CSV', async () => {
    const hotel = (await createHotel(ctx, admin, { name: 'Звітний', city: 'Одеса' })).id;
    const room = (await createRoom(ctx, admin, hotel, { pricePerNight: 1000 })).id;
    const desk = await createReceptionist(ctx, admin, hotel);
    const customer = await registerCustomer(ctx);
    const dates = stayDates(ctx, 3, 4);
    const booking = await call(ctx, 'POST', '/bookings', { token: customer.token, body: { roomId: room, ...dates, guests: 1 } });
    await call(ctx, 'POST', `/desk/bookings/${booking.json.id}/confirm`, { token: desk.token });

    // A period holding only the first two nights of the stay.
    const period = { from: dates.checkIn, to: stayDates(ctx, 4, 0).checkIn };
    const hotels = await call(ctx, 'GET', '/admin/reports/hotels', { token: admin, query: period });
    expect(hotels.json.find((row: { hotelId: number }) => row.hotelId === hotel)).toMatchObject({
      bookings: 1,
      nights: 2,
      revenue: 2000,
      rooms: 1,
      occupancy: 100,
    });
    const people = await call(ctx, 'GET', '/admin/reports/receptionists', { token: admin, query: period });
    // The stay's nights belong to the period of the stay; the confirmation happened today, outside it.
    expect(people.json.find((row: { email: string }) => row.email === desk.email)).toMatchObject({
      confirmed: 0,
      nights: 2,
      revenue: 2000,
    });
    const today = stayDates(ctx, 0, 0).checkIn;
    const withToday = await call(ctx, 'GET', '/admin/reports/receptionists', {
      token: admin,
      query: { from: today, to: dates.checkOut },
    });
    expect(withToday.json.find((row: { email: string }) => row.email === desk.email)).toMatchObject({
      confirmed: 1,
      nights: 4,
      revenue: 4000,
    });

    const csv = await call(ctx, 'GET', '/admin/reports/hotels.csv', { token: admin, query: period });
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain(`report-hotels-${period.from}-${period.to}.csv`);
    expect(csv.text).toContain('Звітний,Одеса,1,1,2,2000,100');
    const peopleCsv = await call(ctx, 'GET', '/admin/reports/receptionists.csv', { token: admin, query: period });
    expect(peopleCsv.text.split('\r\n')[0]).toContain('Працівник');

    const reversed = await call(ctx, 'GET', '/admin/reports/hotels', {
      token: admin,
      query: { from: period.to, to: period.from },
    });
    expect(reversed.status).toBe(422);
  });
});
