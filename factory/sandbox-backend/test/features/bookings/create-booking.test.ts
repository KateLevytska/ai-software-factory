// B-02: POST /bookings (scenario S-02).
import { describe, expect, it } from 'vitest';
import { BookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { buildBearer, freeRoom, buildStay, testApp } from '../../support/app.ts';

describe('POST /bookings', () => {
  it('B-02 AC-1: books a free room as CONFIRMED with the total for the stay @BKG-LC-001', async () => {
    const app = await testApp();
    const room = await freeRoom(app, { pricePerNight: '120.00' });

    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: buildStay(room, '2027-03-10', '2027-03-13'),
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      roomId: room,
      checkIn: '2027-03-10',
      checkOut: '2027-03-13',
      status: BookingStatus.Confirmed,
      total: '360.00',
      currency: PRODUCT_CONFIG.identity.currency, // the owner's currency, never one of the test's (DEF-PRC-01)
    });
  });

  it('B-02 AC-1: requires a signed-in customer', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      payload: buildStay(room, '2027-03-10', '2027-03-11'),
    });
    expect(response.statusCode).toBe(401);
  });

  it('B-02 AC-1: an unknown room is not found', async () => {
    const app = await testApp();
    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: buildStay('00000000-0000-4000-8000-000000000000', '2027-03-10', '2027-03-11'),
    });
    expect(response.statusCode).toBe(404);
  });

  it('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const headers = await buildBearer(app);
    await app.inject({
      method: 'POST',
      url: '/bookings',
      headers,
      payload: buildStay(room, '2027-03-10', '2027-03-13'),
    });

    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers,
      payload: buildStay(room, '2027-03-12', '2027-03-14'),
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ status: 409, rule: 'BKG-INV-001' });
  });

  it('B-02 AC-2: touching stays are allowed @BKG-INV-001', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const headers = await buildBearer(app);
    const first = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers,
      payload: buildStay(room, '2027-03-10', '2027-03-13'),
    });
    const next = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers,
      payload: buildStay(room, '2027-03-13', '2027-03-15'),
    });
    expect([first.statusCode, next.statusCode]).toEqual([201, 201]);
  });

  it('B-02 AC-2: parallel requests for the same stay book once @BKG-INV-001', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const headers = await buildBearer(app);
    const sendRequest = () =>
      app.inject({
        method: 'POST',
        url: '/bookings',
        headers,
        payload: buildStay(room, '2027-04-01', '2027-04-03'),
      });

    const codes = (await Promise.all([sendRequest(), sendRequest(), sendRequest()]))
      .map(response => response.statusCode)
      .sort();

    expect(codes).toEqual([201, 409, 409]);
  });

  it('B-02 AC-3: more guests than the room takes is rejected @BKG-INV-002', async () => {
    const app = await testApp();
    const room = await freeRoom(app, { capacity: 2 });
    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: { ...buildStay(room, '2027-03-10', '2027-03-11'), guests: 3 },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      rule: 'BKG-INV-002',
      detail: 'This room takes up to 2 guests.',
    });
  });

  it('B-02 AC-3: a stay outside the booking window is rejected like a search @BKG-INV-003', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: buildStay(room, '2027-02-20', '2027-02-22'),
    });
    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ rule: 'BKG-INV-003' });
  });
});
