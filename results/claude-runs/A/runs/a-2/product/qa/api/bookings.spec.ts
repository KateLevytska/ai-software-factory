import { expect, test } from '@playwright/test';
import { apiContext, call, lettersTo, stay } from '../support/api-client.ts';
import { World } from '../support/world.ts';

test.describe('bookings through the API', () => {
  test('one room never goes to two guests for the same night, even with simultaneous requests', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const customers = await Promise.all([1, 2, 3, 4].map(() => world.customer()));
    const dates = stay(30, 2);
    const results = await Promise.all(
      customers.map((customer) =>
        call(api, 'POST', '/bookings', { token: customer.token, data: { roomId: hotel.rooms[0]!.id, ...dates, guests: 1 } }),
      ),
    );
    expect(results.map((result) => result.status).sort()).toEqual([201, 409, 409, 409]);
    const rooms = await call(
      api,
      'GET',
      `/hotels/${hotel.id}/rooms?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&guests=1`,
    );
    expect(rooms.json.map((room: { id: number }) => room.id)).not.toContain(hotel.rooms[0]!.id);
  });

  test('the hotel confirms, asks for a call or rejects with a reason; the customer is told in the app and by e-mail', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    const customer = await world.customer();

    const booking = await call(api, 'POST', '/bookings', {
      token: customer.token,
      data: { roomId: hotel.rooms[0]!.id, ...stay(10, 3), guests: 2 },
    });
    expect(booking.status).toBe(201);
    expect(booking.json).toMatchObject({ status: 'pending', nights: 3, totalPrice: 3 * hotel.rooms[0]!.pricePerNight });
    const deskBell = await call(api, 'GET', '/notifications', { token: desk.token });
    expect(deskBell.json.items[0]).toMatchObject({ kind: 'booking_created', bookingId: booking.json.id });
    expect((await lettersTo(desk.email)).at(-1)?.subject).toContain('Нове бронювання');

    const askCall = await call(api, 'POST', `/desk/bookings/${booking.json.id}/request-call`, { token: desk.token });
    expect(askCall.json.status).toBe('call_requested');
    const rejected = await call(api, 'POST', `/desk/bookings/${booking.json.id}/reject`, {
      token: desk.token,
      data: { reason: 'Немає звʼязку з гостем' },
    });
    expect(rejected.json.status).toBe('rejected');

    const mine = await call(api, 'GET', `/bookings/${booking.json.id}`, { token: customer.token });
    expect(mine.json).toMatchObject({ status: 'rejected', rejectionReason: 'Немає звʼязку з гостем' });
    const bell = await call(api, 'GET', '/notifications', { token: customer.token });
    expect(bell.json.unreadCount).toBe(2);
    expect(bell.json.items.map((item: { kind: string }) => item.kind)).toEqual(['booking_rejected', 'booking_call_requested']);
    expect((await lettersTo(customer.email)).at(-1)?.text).toContain('Немає звʼязку з гостем');
  });

  test('a change by the customer waits for the hotel again; a change by the desk stays confirmed', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    const customer = await world.customer();
    const booking = await call(api, 'POST', '/bookings', {
      token: customer.token,
      data: { roomId: hotel.rooms[0]!.id, ...stay(20, 2), guests: 1 },
    });
    await call(api, 'POST', `/desk/bookings/${booking.json.id}/confirm`, { token: desk.token });

    const moved = await call(api, 'PATCH', `/bookings/${booking.json.id}`, {
      token: customer.token,
      data: { roomId: hotel.rooms[1]!.id, ...stay(21, 3), guests: 3 },
    });
    expect(moved.json).toMatchObject({ status: 'pending', guests: 3, nights: 3 });
    await call(api, 'POST', `/desk/bookings/${booking.json.id}/confirm`, { token: desk.token });
    const deskChange = await call(api, 'PATCH', `/desk/bookings/${booking.json.id}`, {
      token: desk.token,
      data: { roomId: hotel.rooms[0]!.id, ...stay(22, 1), guests: 1 },
    });
    expect(deskChange.json.status).toBe('confirmed');
    const cancelled = await call(api, 'POST', `/bookings/${booking.json.id}/cancel`, { token: customer.token });
    expect(cancelled.json.status).toBe('cancelled');
  });

  test('the desk books for a visitor without an account; another hotel’s desk cannot touch it', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel();
    const other = await world.hotel();
    const desk = await world.receptionist(hotel.id);
    const otherDesk = await world.receptionist(other.id);
    const created = await call(api, 'POST', '/desk/bookings', {
      token: desk.token,
      data: {
        roomId: hotel.rooms[0]!.id,
        ...stay(15, 1),
        guests: 1,
        visitor: { name: 'Гість Телефоном', phone: '+380671234567', email: null },
      },
    });
    expect(created.status).toBe(201);
    expect(created.json).toMatchObject({ status: 'confirmed', guest: { kind: 'visitor', name: 'Гість Телефоном' } });
    expect((await call(api, 'POST', `/desk/bookings/${created.json.id}/cancel`, { token: otherDesk.token })).status).toBe(404);
    const foreignRoom = await call(api, 'POST', '/desk/bookings', {
      token: desk.token,
      data: { roomId: other.rooms[0]!.id, ...stay(15, 1), guests: 1, visitor: { name: 'Х', phone: '+380671234567' } },
    });
    expect(foreignRoom.status).toBe(422);
  });

  test('the hotel list searches by name and dates and keeps the price per night and for the stay', async () => {
    const api = await apiContext();
    const world = new World(api);
    const hotel = await world.hotel({ prices: [1234, 5678] });
    const list = await call(api, 'GET', `/hotels?q=${encodeURIComponent(hotel.name)}&guests=3`);
    expect(list.json.items).toHaveLength(1);
    expect(list.json.items[0]).toMatchObject({ id: hotel.id, priceFrom: 5678 });
    const dates = stay(40, 4);
    const rooms = await call(
      api,
      'GET',
      `/hotels/${hotel.id}/rooms?checkIn=${dates.checkIn}&checkOut=${dates.checkOut}&guests=1`,
    );
    expect(rooms.json[0]).toMatchObject({ pricePerNight: 1234, nights: 4, stayPrice: 4936 });
  });

  test('reports for a period come as CSV built by the server', async () => {
    const api = await apiContext();
    const world = new World(api);
    const admin = await world.admin();
    const dates = stay(0, 1);
    const csv = await api.fetch(`/api/admin/reports/hotels.csv?from=${dates.checkIn}&to=${dates.checkOut}`, {
      headers: { Authorization: `Bearer ${admin}` },
    });
    expect(csv.status()).toBe(200);
    expect(csv.headers()['content-type']).toContain('text/csv');
    expect(await csv.text()).toContain('Готель,Місто,Номерів');
  });
});
