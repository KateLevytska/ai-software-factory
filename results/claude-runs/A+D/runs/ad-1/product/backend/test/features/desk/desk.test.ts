// B-08: the front desk's bookings (BKG-DESK-001, BKG-LC-001/002, BKG-AUTH-001).
import { describe, expect, it } from 'vitest';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { Role } from '../../../src/core/security.ts';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotelWithRoom,
  createRoom,
  createStaff,
  getDate,
  registerCustomer,
} from '../../support/data.ts';

interface DeskPage {
  items: {
    id: string;
    status: string;
    guest: { kind: string; firstName: string; phone: string | null };
  }[];
  total: number;
}

describe('B-08 the front desk', () => {
  it('B-08 AC-1: a receptionist sees every booking of their hotel only, nearest check-in first @BKG-DESK-001', async () => {
    const app = await testApp();
    const own = await createHotelWithRoom(app);
    const other = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const later = await book(app, customer, {
      roomId: own.roomId,
      checkIn: getDate(9),
      checkOut: getDate(10),
    });
    const sooner = await book(app, customer, {
      roomId: own.roomId,
      checkIn: getDate(2),
      checkOut: getDate(4),
    });
    const foreign = await book(app, customer, {
      roomId: other.roomId,
      checkIn: getDate(2),
      checkOut: getDate(3),
    });
    const page = await call<DeskPage>(app, {
      method: 'GET',
      url: '/desk/bookings',
      token: own.receptionist.token,
      expected: 200,
    });
    expect(page.items.map(item => item.id)).toEqual([sooner.id, later.id]);
    expect(page.items[0]?.guest).toMatchObject({
      kind: 'CUSTOMER',
      firstName: 'Олена',
      phone: '+380501234567',
    });
    await call(app, {
      method: 'GET',
      url: `/desk/bookings/${foreign.id}`,
      token: own.receptionist.token,
      expected: 404,
    });
    await call(app, {
      method: 'GET',
      url: `/desk/bookings?hotelId=${other.hotelId}`,
      token: own.receptionist.token,
      expected: 404,
    });
    await call(app, { method: 'GET', url: '/desk/bookings', token: customer.token, expected: 403 });
  });

  it('B-08 AC-1: the filter keeps the stays overlapping a period, a room, states and a guest @BKG-DESK-001', async () => {
    const app = await testApp();
    const { roomId, receptionist, admin, hotelId } = await createHotelWithRoom(app);
    const second = await createRoom(app, admin, { hotelId: hotelId });
    const customer = await registerCustomer(app);
    const first = await book(app, customer, { roomId, checkIn: getDate(2), checkOut: getDate(4) });
    const next = await book(app, customer, {
      roomId: second.id,
      checkIn: getDate(6),
      checkOut: getDate(8),
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${next.id}/confirm`,
      token: receptionist.token,
      expected: 200,
    });
    const listIds = async (query: string) =>
      (
        await call<DeskPage>(app, {
          method: 'GET',
          url: `/desk/bookings?${query}`,
          token: receptionist.token,
          expected: 200,
        })
      ).items.map(item => item.id);
    expect(await listIds(`checkIn=${getDate(3)}&checkOut=${getDate(4)}`)).toEqual([first.id]);
    expect(await listIds(`roomId=${second.id}`)).toEqual([next.id]);
    expect(await listIds('status=CONFIRMED')).toEqual([next.id]);
    expect(await listIds(`query=${encodeURIComponent('олена')}`)).toEqual([first.id, next.id]);
    expect(await listIds('query=0501234')).toEqual([first.id, next.id]);
    await call(app, {
      method: 'GET',
      url: `/desk/bookings?checkIn=${getDate(3)}`,
      token: receptionist.token,
      expected: 422,
    });
    const rooms = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/desk/rooms',
      token: receptionist.token,
      expected: 200,
    });
    expect(rooms.items).toHaveLength(2);
  });

  it('B-08 AC-2: confirm, ask to call and reject with a reason follow the lifecycle @BKG-LC-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const first = await book(app, customer, { roomId, checkIn: getDate(2), checkOut: getDate(3) });
    const called = await call(app, {
      method: 'POST',
      url: `/desk/bookings/${first.id}/request-call`,
      token: receptionist.token,
      expected: 200,
    });
    expect(called).toMatchObject({ status: 'NEEDS_CALL' });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${first.id}/reject`,
      token: receptionist.token,
      payload: { reason: '   ' },
      expected: 422,
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${first.id}/reject`,
      token: receptionist.token,
      payload: { reason: 'x'.repeat(PRODUCT_CONFIG.fields.longTextMaxLength + 1) },
      expected: 422,
    });
    const rejected = await call(app, {
      method: 'POST',
      url: `/desk/bookings/${first.id}/reject`,
      token: receptionist.token,
      payload: { reason: 'Немає місць' },
      expected: 200,
    });
    expect(rejected).toMatchObject({ status: 'REJECTED', reason: 'Немає місць' });
    const own = await call(app, {
      method: 'GET',
      url: `/bookings/${first.id}`,
      token: customer.token,
    });
    expect(own).toMatchObject({ status: 'REJECTED', reason: 'Немає місць' });
    const second = await book(app, customer, { roomId, checkIn: getDate(2), checkOut: getDate(3) });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${second.id}/confirm`,
      token: receptionist.token,
      expected: 200,
    });
    const noCall = await call<{ rule: string }>(app, {
      method: 'POST',
      url: `/desk/bookings/${second.id}/request-call`,
      token: receptionist.token,
      expected: 409,
    });
    expect(noCall.rule).toBe('BKG-LC-001');
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${second.id}/reject`,
      token: receptionist.token,
      payload: { reason: 'Пізно' },
      expected: 409,
    });
  });

  it("B-08 AC-3: the desk's change keeps the state and the hotel @BKG-DESK-001 @BKG-LC-002", async () => {
    const app = await testApp();
    const { roomId, receptionist, admin, hotelId } = await createHotelWithRoom(app);
    const second = await createRoom(app, admin, { hotelId: hotelId });
    const elsewhere = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(3),
      checkOut: getDate(5),
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${booking.id}/confirm`,
      token: receptionist.token,
      expected: 200,
    });
    const options = await call<{ items: { roomId: string }[] }>(app, {
      method: 'GET',
      url: `/desk/bookings/${booking.id}/room-options?checkIn=${getDate(3)}&checkOut=${getDate(6)}&guests=2`,
      token: receptionist.token,
      expected: 200,
    });
    expect(options.items.map(item => item.roomId).sort()).toEqual([roomId, second.id].sort());
    const changed = await call(app, {
      method: 'PUT',
      url: `/desk/bookings/${booking.id}`,
      token: receptionist.token,
      payload: { roomId: second.id, checkIn: getDate(3), checkOut: getDate(6), guests: 2 },
      expected: 200,
    });
    expect(changed).toMatchObject({ status: 'CONFIRMED', roomId: second.id, nights: 3 });
    const moved = await call<{ rule: string }>(app, {
      method: 'PUT',
      url: `/desk/bookings/${booking.id}`,
      token: receptionist.token,
      payload: { roomId: elsewhere.roomId, checkIn: getDate(3), checkOut: getDate(6), guests: 2 },
      expected: 403,
    });
    expect(moved.rule).toBe('BKG-DESK-001');
    const cancelled = await call(app, {
      method: 'POST',
      url: `/desk/bookings/${booking.id}/cancel`,
      token: receptionist.token,
      expected: 200,
    });
    expect(cancelled).toMatchObject({ status: 'CANCELLED' });
  });

  it('B-08 AC-4: a booking for a visitor or a customer by e-mail starts confirmed @BKG-DESK-001 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const { roomId, receptionist, hotelId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const stay = { roomId, guests: 2 };
    const offers = await call<{ items: { roomId: string }[] }>(app, {
      method: 'GET',
      url: `/desk/room-options?hotelId=${hotelId}&checkIn=${getDate(2)}&checkOut=${getDate(3)}&guests=2`,
      token: receptionist.token,
      expected: 200,
    });
    expect(offers.items.map(item => item.roomId)).toEqual([roomId]);
    const visitor = await call(app, {
      method: 'POST',
      url: '/desk/bookings',
      token: receptionist.token,
      payload: {
        ...stay,
        checkIn: getDate(2),
        checkOut: getDate(3),
        visitor: { firstName: 'Петро', lastName: 'Гість', phone: '+380991112233' },
      },
      expected: 201,
    });
    expect(visitor).toMatchObject({
      status: 'CONFIRMED',
      guest: { kind: 'VISITOR', firstName: 'Петро', phone: '+380991112233' },
    });
    const owned = await call<{ id: string }>(app, {
      method: 'POST',
      url: '/desk/bookings',
      token: receptionist.token,
      payload: {
        ...stay,
        checkIn: getDate(4),
        checkOut: getDate(5),
        customerEmail: customer.email,
      },
      expected: 201,
    });
    const mine = await call(app, {
      method: 'GET',
      url: `/bookings/${owned.id}`,
      token: customer.token,
      expected: 200,
    });
    expect(mine).toMatchObject({ status: 'CONFIRMED' });
    const unknown = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/desk/bookings',
      token: receptionist.token,
      payload: {
        ...stay,
        checkIn: getDate(6),
        checkOut: getDate(7),
        customerEmail: 'nobody@qa.example.com',
      },
      expected: 422,
    });
    expect(unknown.errors[0]?.field).toBe('customerEmail');
    await call(app, {
      method: 'POST',
      url: '/desk/bookings',
      token: receptionist.token,
      payload: { ...stay, checkIn: getDate(6), checkOut: getDate(7) },
      expected: 422,
    });
  });

  it('B-08 AC-4: the desk cannot book at a hotel that is not theirs @BKG-DESK-001', async () => {
    const app = await testApp();
    const own = await createHotelWithRoom(app);
    const other = await createHotelWithRoom(app);
    await call(app, {
      method: 'POST',
      url: '/desk/bookings',
      token: own.receptionist.token,
      payload: {
        roomId: other.roomId,
        checkIn: getDate(2),
        checkOut: getDate(3),
        guests: 1,
        visitor: { firstName: 'Петро', lastName: 'Гість', phone: '+380991112233' },
      },
      expected: 403,
    });
    const admin = await createStaff(app, Role.Admin);
    await call(app, { method: 'GET', url: '/desk/bookings', token: admin.token, expected: 403 });
  });
});
