// QA-DATA-07: test support deletes for good what tests made — the ids a test names, and a sweep
// of everything marked as test data — and never what carries no mark.
import { describe, expect, it } from 'vitest';
import { buildBearer, buildStay, freeRoom, testApp } from '../../support/app.ts';

type App = Awaited<ReturnType<typeof testApp>>;

const createMarkedRoom = async (app: App): Promise<string> => {
  const response = await app.inject({
    method: 'POST',
    url: '/test/rooms',
    payload: { roomType: `QA room ${crypto.randomUUID()}`, capacity: 2, pricePerNight: '80.00' },
  });
  expect(response.statusCode).toBe(201);
  return response.json<{ roomId: string }>().roomId;
};

const listOfferIds = async (app: App): Promise<string[]> => {
  const response = await app.inject({
    method: 'GET',
    url: '/room-offers',
    query: { checkIn: '2027-03-20', checkOut: '2027-03-22', guests: '1' },
  });
  return response.json<{ roomId: string }[]>().map(offer => offer.roomId);
};

describe('test support cleanup', () => {
  it('deletes the rooms a test names with their bookings, and ignores unknown ids', async () => {
    const app = await testApp();
    const room = await createMarkedRoom(app);
    const booked = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: buildStay(room, '2027-03-10', '2027-03-12'),
    });
    expect(booked.statusCode).toBe(201);

    const cleanup = await app.inject({
      method: 'POST',
      url: '/test/cleanup',
      payload: { rooms: [room, crypto.randomUUID()] },
    });

    expect(cleanup.statusCode).toBe(200);
    expect(cleanup.json()).toEqual({ rooms: 1, bookings: 1 });
    expect(await listOfferIds(app)).not.toContain(room);
  });

  it('sweeps every room marked as test data and keeps the rooms without the mark', async () => {
    const app = await testApp();
    const marked = await createMarkedRoom(app);
    const unmarked = await freeRoom(app);

    const sweep = await app.inject({ method: 'POST', url: '/test/sweep' });

    expect(sweep.statusCode).toBe(200);
    expect(sweep.json<{ rooms: number }>().rooms).toBeGreaterThanOrEqual(1);
    const left = await listOfferIds(app);
    expect(left).not.toContain(marked);
    expect(left).toContain(unmarked);
  });
});
