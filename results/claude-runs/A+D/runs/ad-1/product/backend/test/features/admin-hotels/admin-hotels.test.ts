// B-10: the admin's hotels and rooms (BKG-RES-003, DEF-FORM-01/02/03).
import { describe, expect, it } from 'vitest';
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
  KYIV,
  makeName,
  registerCustomer,
} from '../../support/data.ts';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const HOTEL = {
  city: 'Київ',
  country: 'Україна',
  stars: 4,
  description: 'Опис',
  amenities: ['wifi'],
  checkInTime: '15:00',
  receptionistIds: [],
  photos: [],
};

describe('B-10 the admin’s hotels and rooms', () => {
  it('B-10 AC-1: a hotel saves its zone, map link, receptionists and photos in order @BKG-RES-003', async () => {
    const app = await testApp({
      resolveShortLink: async () => 'https://www.google.com/maps/place/X/@49.84,24.03,17z',
    });
    const admin = await createStaff(app, Role.Admin);
    const receptionist = await createStaff(app, Role.Receptionist);
    const keys = [];
    for (let i = 0; i < 2; i++) {
      const upload = await call<{ key: string }>(app, {
        method: 'POST',
        url: '/uploads',
        token: admin.token,
        headers: { 'content-type': 'image/png' },
        payload: PNG,
        expected: 201,
      });
      keys.push(upload.key);
    }
    const hotel = await call<{ id: string }>(app, {
      method: 'POST',
      url: '/admin/hotels',
      token: admin.token,
      payload: {
        ...HOTEL,
        name: makeName('Hotel'),
        timeZone: KYIV,
        mapLink: 'https://maps.app.goo.gl/abc',
        receptionistIds: [receptionist.id],
        photos: keys,
      },
      expected: 201,
    });
    expect(hotel).toMatchObject({
      latitude: 49.84,
      longitude: 24.03,
      receptionistIds: [receptionist.id],
      checkInTime: '15:00',
    });
    const reordered = await call<{ photos: { key: string }[] }>(app, {
      method: 'PUT',
      url: `/admin/hotels/${hotel.id}`,
      token: admin.token,
      payload: {
        ...HOTEL,
        name: 'QA Renamed',
        timeZone: KYIV,
        mapLink: null,
        receptionistIds: [],
        photos: [...keys].reverse(),
      },
      expected: 200,
    });
    expect(reordered.photos.map(photo => photo.key)).toEqual([...keys].reverse());
    const page = await call<{ photos: string[] }>(app, {
      method: 'GET',
      url: `/hotels/${hotel.id}`,
      expected: 200,
    });
    expect(page.photos[0]).toContain(keys[1]);
    const list = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/admin/hotels',
      token: admin.token,
      expected: 200,
    });
    expect(list.items.map(item => item.id)).toContain(hotel.id);
  });

  it.each([
    [{ timeZone: 'Mars/Base' }, 'timeZone'],
    [{ mapLink: 'https://example.com/place' }, 'mapLink'],
    [{ photos: ['abc.png'] }, 'photos'],
    [{ receptionistIds: ['7f1c6b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f'] }, 'receptionistIds'],
    [{ amenities: ['sauna'] }, 'amenities.0'],
  ])('B-10 AC-2: a hotel with %j is refused at %s @BKG-RES-003', async (change, field) => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/admin/hotels',
      token: admin.token,
      payload: { ...HOTEL, name: makeName('Hotel'), timeZone: KYIV, mapLink: null, ...change },
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe(field);
  });

  it('B-10 AC-2: a receptionist of another hotel cannot be assigned to a second one @BKG-STAFF-001', async () => {
    const app = await testApp();
    const { admin, receptionist } = await createHotelWithRoom(app);
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/admin/hotels',
      token: admin.token,
      payload: {
        ...HOTEL,
        name: makeName('Hotel'),
        timeZone: KYIV,
        mapLink: null,
        receptionistIds: [receptionist.id],
      },
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('receptionistIds');
  });

  it('B-10 AC-3: rooms are added, read and changed with their closed list of features @BKG-RES-003', async () => {
    const app = await testApp();
    const admin = await createStaff(app, Role.Admin);
    const hotel = await createHotel(app, admin);
    const room = await createRoom(app, admin, { hotelId: hotel.id });
    const changed = await call(app, {
      method: 'PUT',
      url: `/admin/rooms/${room.id}`,
      token: admin.token,
      payload: {
        name: 'QA 12',
        category: 'Люкс',
        rooms: 2,
        capacity: 4,
        size: 40,
        features: ['balcony', 'sea-view'],
        description: ' Опис ',
        pricePerNight: '2500',
        photos: [],
      },
      expected: 200,
    });
    expect(changed).toMatchObject({
      category: 'Люкс',
      capacity: 4,
      pricePerNight: '2500.00',
      description: 'Опис',
      features: ['balcony', 'sea-view'],
    });
    const rooms = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: `/admin/hotels/${hotel.id}/rooms`,
      token: admin.token,
      expected: 200,
    });
    expect(rooms.items.map(item => item.id)).toEqual([room.id]);
    await call(app, {
      method: 'GET',
      url: `/admin/rooms/${room.id}`,
      token: admin.token,
      expected: 200,
    });
    await call(app, {
      method: 'PUT',
      url: `/admin/rooms/${room.id}`,
      token: admin.token,
      payload: {
        name: 'QA 12',
        category: 'Люкс',
        rooms: 2,
        capacity: 4,
        size: 40,
        features: ['jacuzzi'],
        description: '',
        pricePerNight: '2500',
        photos: [],
      },
      expected: 422,
    });
  });

  it('B-10 AC-4: a room or a hotel with a booking not yet over is not deleted; once over it goes, its name kept @BKG-RES-003', async () => {
    const app = await testApp();
    const { admin, hotelId, roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(1),
      checkOut: getDate(2),
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${booking.id}/confirm`,
      token: receptionist.token,
      expected: 200,
    });
    const kept = await call<{ rule: string }>(app, {
      method: 'DELETE',
      url: `/admin/rooms/${roomId}`,
      token: admin.token,
      expected: 409,
    });
    expect(kept.rule).toBe('BKG-RES-003');
    await call(app, {
      method: 'DELETE',
      url: `/admin/hotels/${hotelId}`,
      token: admin.token,
      expected: 409,
    });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-05T10:00:00Z' },
      expected: 204,
    });
    await call(app, {
      method: 'DELETE',
      url: `/admin/rooms/${roomId}`,
      token: admin.token,
      expected: 204,
    });
    await call(app, {
      method: 'GET',
      url: `/admin/rooms/${roomId}`,
      token: admin.token,
      expected: 404,
    });
    const mine = await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: customer.token,
      expected: 200,
    });
    expect(mine).toMatchObject({ status: 'COMPLETED' });
    await call(app, {
      method: 'DELETE',
      url: `/admin/hotels/${hotelId}`,
      token: admin.token,
      expected: 204,
    });
    await call(app, { method: 'GET', url: `/hotels/${hotelId}`, expected: 404 });
    await call(app, {
      method: 'GET',
      url: `/admin/hotels/${hotelId}/rooms`,
      token: admin.token,
      expected: 404,
    });
  });

  it('B-10 AC-5: only an admin manages hotels @BKG-AUTH-001', async () => {
    const app = await testApp();
    const customer = await registerCustomer(app);
    await call(app, { method: 'GET', url: '/admin/hotels', token: customer.token, expected: 403 });
    await call(app, { method: 'GET', url: '/admin/hotels', expected: 401 });
  });
});
