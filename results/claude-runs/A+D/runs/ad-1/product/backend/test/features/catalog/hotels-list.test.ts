// B-03: the hotels list every visitor searches (BKG-RES-002).
import { describe, expect, it } from 'vitest';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotel,
  createRoom,
  createStaff,
  getDate,
  makeName,
  registerCustomer,
} from '../../support/data.ts';

interface Page {
  items: { id: string; name: string; priceFrom: string; amenities: string[]; currency: string }[];
  total: number;
}

describe('B-03 the hotels list', () => {
  it('B-03 AC-1: only hotels that can be booked are listed, each from its cheapest room @BKG-RES-002', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    const cheap = await createHotel(app, admin, { city, name: 'QA A cheap' });
    await createRoom(app, admin, { hotelId: cheap.id, price: '900.00' });
    await createRoom(app, admin, { hotelId: cheap.id, price: '700.50' });
    await createHotel(app, admin, { city, name: 'QA B empty' });
    const page = await call<Page>(app, {
      method: 'GET',
      url: `/hotels?city=${encodeURIComponent(city)}`,
      expected: 200,
    });
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({ id: cheap.id, priceFrom: '700.50', currency: 'UAH' });
  });

  it('B-03 AC-2: with a stay and guests only hotels with a free room for the party are listed @BKG-INV-001 @BKG-INV-002', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    const busy = await createHotel(app, admin, { city });
    const busyRoom = await createRoom(app, admin, { hotelId: busy.id, capacity: 2 });
    const small = await createHotel(app, admin, { city });
    await createRoom(app, admin, { hotelId: small.id, capacity: 1 });
    const free = await createHotel(app, admin, { city });
    await createRoom(app, admin, { hotelId: free.id, capacity: 3, price: '2000.00' });
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId: busyRoom.id, checkIn: getDate(10), checkOut: getDate(13) });
    const query = `city=${encodeURIComponent(city)}&checkIn=${getDate(11)}&checkOut=${getDate(12)}&guests=2`;
    const page = await call<Page>(app, { method: 'GET', url: `/hotels?${query}`, expected: 200 });
    expect(page.items.map(item => item.id)).toEqual([free.id]);
    const touching = `city=${encodeURIComponent(city)}&checkIn=${getDate(13)}&checkOut=${getDate(14)}&guests=2`;
    const later = await call<Page>(app, {
      method: 'GET',
      url: `/hotels?${touching}&sort=price,asc`,
      expected: 200,
    });
    expect(later.items.map(item => item.id)).toEqual([busy.id, free.id]);
    const noStay = await call<Page>(app, {
      method: 'GET',
      url: `/hotels?city=${encodeURIComponent(city)}&guests=3`,
      expected: 200,
    });
    expect(noStay.items.map(item => item.id)).toEqual([free.id]);
  });

  it('B-03 AC-3: amenities and the price range filter the list', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    const pool = await createHotel(app, admin, { city, amenities: ['pool', 'wifi', 'spa'] });
    await createRoom(app, admin, { hotelId: pool.id, price: '3000.00' });
    const plain = await createHotel(app, admin, { city, amenities: ['wifi'] });
    await createRoom(app, admin, { hotelId: plain.id, price: '1000.00' });
    const base = `/hotels?city=${encodeURIComponent(city)}`;
    const withPool = await call<Page>(app, {
      method: 'GET',
      url: `${base}&amenities=pool&amenities=wifi`,
      expected: 200,
    });
    expect(withPool.items.map(item => item.id)).toEqual([pool.id]);
    expect(withPool.items[0]?.amenities).toHaveLength(2);
    const cheap = await call<Page>(app, {
      method: 'GET',
      url: `${base}&priceMin=500&priceMax=1500`,
      expected: 200,
    });
    expect(cheap.items.map(item => item.id)).toEqual([plain.id]);
    await call(app, { method: 'GET', url: `${base}&priceMin=2000&priceMax=1000`, expected: 422 });
  });

  it('B-03 AC-4: the list is sorted by popularity or by price, ties by name @BKG-HOME-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    const quiet = await createHotel(app, admin, { city, name: 'QA Alpha' });
    await createRoom(app, admin, { hotelId: quiet.id, price: '500.00' });
    const busy = await createHotel(app, admin, { city, name: 'QA Beta' });
    const room = await createRoom(app, admin, { hotelId: busy.id, price: '800.00' });
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId: room.id, checkIn: getDate(3), checkOut: getDate(4) });
    const base = `/hotels?city=${encodeURIComponent(city)}`;
    const popular = await call<Page>(app, { method: 'GET', url: base, expected: 200 });
    expect(popular.items.map(item => item.id)).toEqual([busy.id, quiet.id]);
    const byPrice = await call<Page>(app, {
      method: 'GET',
      url: `${base}&sort=price,desc`,
      expected: 200,
    });
    expect(byPrice.items.map(item => item.id)).toEqual([busy.id, quiet.id]);
    const ascending = await call<Page>(app, {
      method: 'GET',
      url: `${base}&sort=popularity,asc`,
      expected: 200,
    });
    expect(ascending.items.map(item => item.id)).toEqual([quiet.id, busy.id]);
  });

  it('B-03 AC-5: pages of the asked size with the total', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    for (const name of ['QA 1', 'QA 2', 'QA 3']) {
      const hotel = await createHotel(app, admin, { city, name });
      await createRoom(app, admin, { hotelId: hotel.id });
    }
    const page = await call<Page>(app, {
      method: 'GET',
      url: `/hotels?city=${encodeURIComponent(city)}&size=2&page=1`,
      expected: 200,
    });
    expect(page).toMatchObject({ total: 3, page: 1, size: 2 });
    expect(page.items.map(item => item.name)).toEqual(['QA 3']);
  });

  it.each([
    ['size=0', 'size'],
    ['size=51', 'size'],
    ['page=-1', 'page'],
    ['sort=rating,asc', 'sort'],
    ['stars=4', 'stars'],
    ['DISHTYPE=x', 'DISHTYPE'],
    ['guests=0', 'guests'],
    [`checkIn=${getDate(2)}`, 'checkOut'],
    [`checkIn=${getDate(2)}&checkOut=${getDate(2)}`, 'checkOut'],
    [`checkIn=${getDate(-3)}&checkOut=${getDate(2)}`, 'checkIn'],
    ['city=Kyiv&hotelId=7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f', 'hotelId'],
  ])('B-03 AC-6: %s is refused naming the field %s @BKG-RES-002', async (query, field) => {
    const app = await testApp();
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'GET',
      url: `/hotels?${query}`,
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe(field);
  });

  it('B-03 AC-7: the destinations are the cities, then the hotels that have rooms', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const city = makeName('City');
    const hotel = await createHotel(app, admin, { city });
    await createRoom(app, admin, { hotelId: hotel.id });
    const empty = await createHotel(app, admin, { city: makeName('Empty') });
    const destinations = await call<{ cities: string[]; hotels: { id: string }[] }>(app, {
      method: 'GET',
      url: '/destinations',
      expected: 200,
    });
    expect(destinations.cities).toContain(city);
    expect(destinations.hotels.map(item => item.id)).toContain(hotel.id);
    expect(destinations.hotels.map(item => item.id)).not.toContain(empty.id);
  });
});
