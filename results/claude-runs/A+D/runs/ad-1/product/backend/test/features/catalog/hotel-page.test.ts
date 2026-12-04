// B-04 popular hotels (BKG-HOME-001) and B-05 a hotel's page and its free rooms (BKG-RES-001).
import { describe, expect, it } from 'vitest';
import { addDays } from '../../../src/core/dates.ts';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotel,
  createHotelWithRoom,
  createRoom,
  createStaff,
  getDate,
  registerCustomer,
} from '../../support/data.ts';

interface Offers {
  items: {
    roomId: string;
    nights: number;
    pricePerNight: string;
    totalPrice: string;
    description: string;
  }[];
  categories: string[];
}

describe('B-04 popular hotels', () => {
  it('B-04 AC-1: hotels are ranked by their bookings of the last 30 days, cancelled ones not counted @BKG-HOME-001', async () => {
    // Its own moment in time: only this test's bookings fall into the 30 days before it.
    const app = await testApp({ now: '2029-06-01T10:00:00Z' });
    const getStayDate = (days: number) => addDays('2029-06-01', days);
    const admin = await createStaff(app, Role.Admin);
    const first = await createHotel(app, admin, { name: 'QA ZZ popular first' });
    const firstRoom = await createRoom(app, admin, { hotelId: first.id });
    const second = await createHotel(app, admin, { name: 'QA ZZ popular second' });
    const secondRoom = await createRoom(app, admin, { hotelId: second.id });
    const customer = await registerCustomer(app);
    await book(app, customer, {
      roomId: firstRoom.id,
      checkIn: getStayDate(5),
      checkOut: getStayDate(6),
    });
    await book(app, customer, {
      roomId: firstRoom.id,
      checkIn: getStayDate(7),
      checkOut: getStayDate(8),
    });
    for (const days of [5, 7, 9]) {
      const booking = await book(app, customer, {
        roomId: secondRoom.id,
        checkIn: getStayDate(days),
        checkOut: getStayDate(days + 1),
      });
      if (days !== 5)
        await call(app, {
          method: 'POST',
          url: `/bookings/${booking.id}/cancel`,
          token: customer.token,
          expected: 200,
        });
    }
    const popular = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/popular-hotels?limit=2',
      expected: 200,
    });
    expect(popular.items.map(item => item.id)).toEqual([first.id, second.id]);
  });

  it('B-04 AC-2: the rooms free tonight leave out a room booked tonight, not one checking out today @BKG-HOME-001', async () => {
    const app = await testApp();
    const { admin, hotelId, roomId } = await createHotelWithRoom(app, { name: 'QA AAA tonight' });
    await createRoom(app, admin, { hotelId: hotelId });
    const checkingOut = await createRoom(app, admin, { hotelId: hotelId });
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId, checkIn: getDate(0), checkOut: getDate(2) });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-02-27T10:00:00Z' },
      expected: 204,
    });
    await book(app, customer, {
      roomId: checkingOut.id,
      checkIn: getDate(-1),
      checkOut: getDate(0),
    });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-01T10:00:00Z' },
      expected: 204,
    });
    const popular = await call<{ items: { id: string; freeRoomsTonight: number }[] }>(app, {
      method: 'GET',
      url: '/popular-hotels?limit=12',
      expected: 200,
    });
    expect(popular.items.find(item => item.id === hotelId)?.freeRoomsTonight).toBe(2);
  });

  it('B-04 AC-3: a limit outside 1–12 is refused @BKG-HOME-001', async () => {
    const app = await testApp();
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'GET',
      url: '/popular-hotels?limit=13',
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('limit');
    const defaults = await call<{ items: unknown[] }>(app, {
      method: 'GET',
      url: '/popular-hotels',
      expected: 200,
    });
    expect(defaults.items.length).toBeLessThanOrEqual(4);
  });
});

describe('B-05 a hotel page', () => {
  it('B-05 AC-1: the details of a hotel and its score; an unknown hotel is 404 @BKG-RES-001', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const hotel = await createHotel(app, admin, {
      mapLink: 'https://www.google.com/maps/place/Kyiv/@50.4501,30.5234,15z',
    });
    const details = await call(app, { method: 'GET', url: `/hotels/${hotel.id}`, expected: 200 });
    expect(details).toMatchObject({
      id: hotel.id,
      latitude: 50.4501,
      longitude: 30.5234,
      score: null,
      reviewCount: null,
      photos: [],
    });
    const missing = await call<{ rule: string }>(app, {
      method: 'GET',
      url: '/hotels/7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f',
      expected: 404,
    });
    expect(missing.rule).toBe('BKG-RES-001');
  });

  it('B-05 AC-2: free rooms that hold the party, with the price per night and of the stay @BKG-RES-001 @BKG-INV-001', async () => {
    const app = await testApp();
    const { admin, hotelId, roomId } = await createHotelWithRoom(app, { price: '1500.00' });
    const free = await createRoom(app, admin, {
      hotelId: hotelId,
      price: '1100.00',
      category: 'Люкс',
    });
    await createRoom(app, admin, { hotelId: hotelId, capacity: 1 });
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId, checkIn: getDate(12), checkOut: getDate(15) });
    const url = `/hotels/${hotelId}/room-offers?checkIn=${getDate(12)}&checkOut=${getDate(15)}&guests=2`;
    const offers = await call<Offers>(app, { method: 'GET', url, expected: 200 });
    expect(offers.items.map(item => item.roomId)).toEqual([free.id]);
    expect(offers.items[0]).toMatchObject({
      nights: 3,
      pricePerNight: '1100.00',
      totalPrice: '3300.00',
      description: 'Тихий номер.',
    });
    expect(offers.categories).toEqual(['Люкс', 'Стандарт']);
    const after = `/hotels/${hotelId}/room-offers?checkIn=${getDate(15)}&checkOut=${getDate(18)}&guests=2`;
    const both = await call<Offers>(app, { method: 'GET', url: after, expected: 200 });
    expect(both.items.map(item => item.roomId)).toEqual([free.id, roomId]);
  });

  it('B-05 AC-3: the category and the number of rooms narrow the offers @BKG-RES-001', async () => {
    const app = await testApp();
    const { admin, hotelId } = await createHotelWithRoom(app);
    const suite = await createRoom(app, admin, { hotelId: hotelId, category: 'Люкс', rooms: 3 });
    const base = `/hotels/${hotelId}/room-offers?checkIn=${getDate(2)}&checkOut=${getDate(3)}&guests=1`;
    const lux = await call<Offers>(app, {
      method: 'GET',
      url: `${base}&category=${encodeURIComponent('Люкс')}`,
      expected: 200,
    });
    expect(lux.items.map(item => item.roomId)).toEqual([suite.id]);
    const large = await call<Offers>(app, { method: 'GET', url: `${base}&rooms=3`, expected: 200 });
    expect(large.items.map(item => item.roomId)).toEqual([suite.id]);
  });

  it('B-05 AC-4: an invalid stay is refused with the field and its rule @BKG-INV-003 @BKG-INV-004', async () => {
    const app = await testApp({ now: '2027-03-01T22:30:00Z' });
    const { hotelId } = await createHotelWithRoom(app);
    const base = `/hotels/${hotelId}/room-offers?guests=2`;
    const yesterday = await call<{ rule: string; errors: { field: string }[] }>(app, {
      method: 'GET',
      url: `${base}&checkIn=${getDate(0)}&checkOut=${getDate(1)}`,
      expected: 422,
    });
    expect(yesterday).toMatchObject({ rule: 'BKG-INV-003', errors: [{ field: 'checkIn' }] });
    await call(app, {
      method: 'GET',
      url: `${base}&checkIn=${getDate(1)}&checkOut=${getDate(2)}`,
      expected: 200,
    });
    await call(app, {
      method: 'GET',
      url: `${base}&checkIn=${getDate(367)}&checkOut=${getDate(368)}`,
      expected: 422,
    });
    await call(app, {
      method: 'GET',
      url: `${base}&checkIn=${getDate(2)}&checkOut=${getDate(33)}`,
      expected: 422,
    });
    await call(app, {
      method: 'GET',
      url: `${base}&checkIn=2027-02-30&checkOut=${getDate(33)}`,
      expected: 422,
    });
    await call(app, {
      method: 'GET',
      url: `/hotels/7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f/room-offers?guests=2&checkIn=${getDate(2)}&checkOut=${getDate(3)}`,
      expected: 404,
    });
  });
});
