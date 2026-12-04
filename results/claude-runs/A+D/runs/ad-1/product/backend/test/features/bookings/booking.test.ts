// B-06: a customer books, reads, changes and cancels (BKG-INV-001…004, BKG-LC-001/002, BKG-AUTH-001).
import { describe, expect, it } from 'vitest';
import { testApp } from '../../support/app.ts';
import {
  book,
  call,
  createHotelWithRoom,
  createRoom,
  getDate,
  makeEmail,
  registerCustomer,
} from '../../support/data.ts';

describe('B-06 a customer books a room', () => {
  it('B-06 AC-1: a booking waits for the hotel and is in My bookings @BKG-LC-001', async () => {
    const app = await testApp();
    const { roomId, hotelId } = await createHotelWithRoom(app, { price: '1000.00' });
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(3),
      checkOut: getDate(5),
    });
    expect(booking).toMatchObject({
      status: 'REQUESTED',
      hotelId,
      nights: 2,
      totalPrice: '2000.00',
      canChange: true,
    });
    const upcoming = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/bookings?tab=upcoming',
      token: customer.token,
      expected: 200,
    });
    expect(upcoming.items.map(item => item.id)).toEqual([booking.id]);
    const cancelled = await call<{ total: number }>(app, {
      method: 'GET',
      url: '/bookings?tab=cancelled',
      token: customer.token,
      expected: 200,
    });
    expect(cancelled.total).toBe(0);
  });

  it('B-06 AC-2: an overlapping stay is refused, a touching one is taken @BKG-INV-001', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    await book(app, customer, { roomId, checkIn: getDate(10), checkOut: getDate(13) });
    const conflict = await call<{ rule: string }>(app, {
      method: 'POST',
      url: '/bookings',
      token: customer.token,
      payload: { roomId, checkIn: getDate(11), checkOut: getDate(14), guests: 2 },
      expected: 409,
    });
    expect(conflict.rule).toBe('BKG-INV-001');
    await book(app, customer, { roomId, checkIn: getDate(13), checkOut: getDate(15) });
  });

  it('B-06 AC-2: two bookings of the same free stay at once: exactly one is taken @BKG-INV-001', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app);
    const [first, second] = await Promise.all([registerCustomer(app), registerCustomer(app)]);
    const payload = { roomId, checkIn: getDate(20), checkOut: getDate(22), guests: 2 };
    const answers = await Promise.all(
      [first, second].map(customer =>
        app.inject({
          method: 'POST',
          url: '/bookings',
          payload,
          headers: { authorization: `Bearer ${customer?.token}` },
        })
      )
    );
    expect(answers.map(answer => answer.statusCode).sort()).toEqual([201, 409]);
  });

  it('B-06 AC-3: a party above the room capacity is refused naming it @BKG-INV-002', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app, { capacity: 2 });
    const customer = await registerCustomer(app);
    const problem = await call<{ rule: string; detail: string }>(app, {
      method: 'POST',
      url: '/bookings',
      token: customer.token,
      payload: { roomId, checkIn: getDate(2), checkOut: getDate(3), guests: 3 },
      expected: 422,
    });
    expect(problem).toMatchObject({ rule: 'BKG-INV-002' });
    expect(problem.detail).toContain('2');
    await call(app, {
      method: 'POST',
      url: '/bookings',
      token: customer.token,
      payload: { roomId, checkIn: getDate(2), checkOut: getDate(3), guests: 0 },
      expected: 422,
    });
  });

  it.each([
    [-1, 1, 'checkIn'],
    [366, 367, 'checkIn'],
    [2, 33, 'checkOut'],
    [4, 4, 'checkOut'],
  ])(
    'B-06 AC-4: a stay from day %i to day %i is refused at %s @BKG-INV-003',
    async (from, to, field) => {
      const app = await testApp();
      const { roomId } = await createHotelWithRoom(app);
      const customer = await registerCustomer(app);
      const problem = await call<{ rule: string; errors: { field: string }[] }>(app, {
        method: 'POST',
        url: '/bookings',
        token: customer.token,
        payload: { roomId, checkIn: getDate(from), checkOut: getDate(to), guests: 1 },
        expected: 422,
      });
      expect(problem).toMatchObject({ rule: 'BKG-INV-003', errors: [{ field }] });
    }
  );

  it('B-06 AC-5: a customer without a phone gives one when booking; it is kept in the profile', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app);
    const session = await call<{ accessToken: string }>(app, {
      method: 'POST',
      url: '/auth/register',
      payload: {
        firstName: 'Іван',
        lastName: 'Без',
        email: makeEmail(),
        password: 'Hotel#2026',
        confirmPassword: 'Hotel#2026',
      },
      expected: 201,
    });
    const stay = { roomId, checkIn: getDate(2), checkOut: getDate(3), guests: 1 };
    const problem = await call<{ errors: { field: string }[] }>(app, {
      method: 'POST',
      url: '/bookings',
      token: session.accessToken,
      payload: stay,
      expected: 422,
    });
    expect(problem.errors[0]?.field).toBe('phone');
    await call(app, {
      method: 'POST',
      url: '/bookings',
      token: session.accessToken,
      payload: { ...stay, phone: '+380631234567' },
      expected: 201,
    });
    const me = await call(app, { method: 'GET', url: '/me', token: session.accessToken });
    expect(me).toMatchObject({ phone: '+380631234567' });
  });

  it("B-06 AC-6: another customer's booking is not found; staff and visitors cannot use customer operations @BKG-AUTH-001", async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
    const [owner, other] = [await registerCustomer(app), await registerCustomer(app)];
    const booking = await book(app, owner, { roomId, checkIn: getDate(2), checkOut: getDate(3) });
    await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: other.token,
      expected: 404,
    });
    await call(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/cancel`,
      token: other.token,
      expected: 404,
    });
    await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: receptionist.token,
      expected: 403,
    });
    await call(app, { method: 'GET', url: '/bookings', expected: 401 });
  });

  it("B-06 AC-7: the owner's change of a confirmed booking waits for the hotel again @BKG-LC-001 @BKG-LC-002", async () => {
    const app = await testApp();
    const { roomId, admin, hotelId, receptionist } = await createHotelWithRoom(app);
    const other = await createRoom(app, admin, { hotelId: hotelId });
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(5),
      checkOut: getDate(7),
    });
    await call(app, {
      method: 'POST',
      url: `/desk/bookings/${booking.id}/confirm`,
      token: receptionist.token,
      expected: 200,
    });
    const own = `/bookings/${booking.id}/room-options?hotelId=${hotelId}&checkIn=${getDate(6)}&checkOut=${getDate(8)}&guests=2`;
    const choices = await call<{ items: { roomId: string }[] }>(app, {
      method: 'GET',
      url: own,
      token: customer.token,
      expected: 200,
    });
    expect(choices.items.map(item => item.roomId)).toContain(roomId);
    const hotels = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: `/bookings/${booking.id}/hotel-options?city=${encodeURIComponent('QA')}&checkIn=${getDate(6)}&checkOut=${getDate(8)}&guests=2`,
      token: customer.token,
      expected: 200,
    });
    expect(hotels.items).toEqual([]);
    const changed = await call(app, {
      method: 'PUT',
      url: `/bookings/${booking.id}`,
      token: customer.token,
      payload: { roomId: other.id, checkIn: getDate(6), checkOut: getDate(8), guests: 2 },
      expected: 200,
    });
    expect(changed).toMatchObject({ status: 'REQUESTED', roomId: other.id, nights: 2 });
    const second = await book(app, customer, { roomId, checkIn: getDate(6), checkOut: getDate(8) });
    const taken = await call<{ rule: string }>(app, {
      method: 'PUT',
      url: `/bookings/${second.id}`,
      token: customer.token,
      payload: { roomId: other.id, checkIn: getDate(7), checkOut: getDate(9), guests: 2 },
      expected: 409,
    });
    expect(taken.rule).toBe('BKG-INV-001');
  });

  it('B-06 AC-8: a cancelled booking keeps its record and frees its nights @BKG-LC-001', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(4),
      checkOut: getDate(6),
    });
    const cancelled = await call(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/cancel`,
      token: customer.token,
      expected: 200,
    });
    expect(cancelled).toMatchObject({ status: 'CANCELLED', canChange: false });
    await book(app, customer, { roomId, checkIn: getDate(4), checkOut: getDate(6) });
    const again = await call<{ rule: string }>(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/cancel`,
      token: customer.token,
      expected: 409,
    });
    expect(again.rule).toBe('BKG-LC-001');
    const tab = await call<{ items: { id: string }[] }>(app, {
      method: 'GET',
      url: '/bookings?tab=cancelled',
      token: customer.token,
      expected: 200,
    });
    expect(tab.items.map(item => item.id)).toEqual([booking.id]);
  });

  it('B-06 AC-9: change and cancel close two hours before check-in in the hotel’s zone @BKG-LC-002', async () => {
    const app = await testApp();
    const { roomId } = await createHotelWithRoom(app);
    const customer = await registerCustomer(app);
    const booking = await book(app, customer, {
      roomId,
      checkIn: getDate(1),
      checkOut: getDate(2),
    });
    const change = { roomId, checkIn: getDate(1), checkOut: getDate(3), guests: 1 };
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-02T09:30:00Z' },
      expected: 204,
    });
    await call(app, {
      method: 'PUT',
      url: `/bookings/${booking.id}`,
      token: customer.token,
      payload: change,
      expected: 200,
    });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-02T10:30:00Z' },
      expected: 204,
    });
    const late = await call<{ rule: string }>(app, {
      method: 'POST',
      url: `/bookings/${booking.id}/cancel`,
      token: customer.token,
      expected: 409,
    });
    expect(late.rule).toBe('BKG-LC-002');
    const read = await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: customer.token,
      expected: 200,
    });
    expect(read).toMatchObject({ canChange: false });
  });

  it('B-06 AC-10: a completed stay is past and reading it changes nothing @BKG-LC-001', async () => {
    const app = await testApp();
    const { roomId, receptionist } = await createHotelWithRoom(app);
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
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-02T13:00:00Z' },
      expected: 204,
    });
    const during = await call(app, {
      method: 'GET',
      url: `/bookings/${booking.id}`,
      token: customer.token,
    });
    expect(during).toMatchObject({ status: 'IN_PROGRESS', canChange: false, canReview: false });
    await call(app, {
      method: 'PUT',
      url: '/test/clock',
      payload: { now: '2027-03-04T13:00:00Z' },
      expected: 204,
    });
    for (let i = 0; i < 2; i++) {
      const past = await call<{ items: { id: string; status: string; canReview: boolean }[] }>(
        app,
        { method: 'GET', url: '/bookings?tab=past', token: customer.token, expected: 200 }
      );
      expect(past.items[0]).toMatchObject({ id: booking.id, status: 'COMPLETED', canReview: true });
    }
  });
});
