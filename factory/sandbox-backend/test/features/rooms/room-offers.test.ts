// B-01: GET /room-offers (scenario S-01).
import { describe, expect, it } from 'vitest';
import { getTodayIn } from '../../../src/core/clock.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { buildBearer, freeRoom, buildStay, testApp } from '../../support/app.ts';

/** Offers for a stay [checkIn, checkOut) and a party (two guests unless said). */
const listOffers = async (
  app: Awaited<ReturnType<typeof testApp>>,
  [checkIn, checkOut]: readonly [string, string],
  guests = 2
) =>
  app.inject({
    method: 'GET',
    url: '/room-offers',
    query: { checkIn, checkOut, guests: String(guests) },
  });

const listIds = (body: { roomId: string }[]) => body.map(offer => offer.roomId);

describe('GET /room-offers', () => {
  it('B-01 AC-1: lists a free room only when it takes the whole party @BKG-INV-002', async () => {
    const app = await testApp();
    const room = await freeRoom(app, { capacity: 2, pricePerNight: '95.50' });

    const forTwo = await listOffers(app, ['2027-03-10', '2027-03-12'], 2);
    const forThree = await listOffers(app, ['2027-03-10', '2027-03-12'], 3);

    expect(forTwo.statusCode).toBe(200);
    expect(
      forTwo.json<{ roomId: string; pricePerNight: number; currency: string }[]>()
    ).toContainEqual(
      expect.objectContaining({
        roomId: room,
        capacity: 2,
        pricePerNight: 95.5,
        currency: PRODUCT_CONFIG.identity.currency,
      })
    );
    expect(listIds(forThree.json())).not.toContain(room);
  });

  it('B-01 AC-1: hides a room with an active booking overlapping the stay @BKG-INV-001', async () => {
    const app = await testApp();
    const room = await freeRoom(app);
    const booked = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: await buildBearer(app),
      payload: buildStay(room, '2027-03-10', '2027-03-13'),
    });
    expect(booked.statusCode).toBe(201);

    expect(listIds((await listOffers(app, ['2027-03-12', '2027-03-14'])).json())).not.toContain(
      room
    );
    expect(listIds((await listOffers(app, ['2027-03-13', '2027-03-15'])).json())).toContain(room); // touching stays
    expect(listIds((await listOffers(app, ['2027-03-08', '2027-03-10'])).json())).toContain(room);
  });

  it.each([
    {
      name: 'check-out not after check-in',
      stay: ['2027-03-10', '2027-03-10'],
      detail: 'Choose at least one night.',
    },
    {
      name: 'check-in in the past',
      stay: ['2027-02-28', '2027-03-02'],
      detail: 'Check-in cannot be in the past.',
    },
    {
      name: 'check-in beyond the window',
      stay: ['2028-03-02', '2028-03-03'],
      detail: 'Bookings open up to 365 days ahead.',
    },
    {
      name: 'longer than 30 nights',
      stay: ['2027-04-01', '2027-05-02'],
      detail: 'A stay can last up to 30 nights.',
    },
  ] as const)(
    'B-01 AC-2: rejects a stay with $name, with 422 and the rule @BKG-INV-003',
    async ({ stay, detail }) => {
      const app = await testApp();
      const response = await listOffers(app, stay);
      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({ status: 422, rule: 'BKG-INV-003', detail });
    }
  );

  it('B-01 AC-2: accepts the first and the last day of the window @BKG-INV-003', async () => {
    const app = await testApp();
    expect((await listOffers(app, ['2027-03-01', '2027-03-02'])).statusCode).toBe(200);
    expect((await listOffers(app, ['2028-02-29', '2028-03-01'])).statusCode).toBe(200);
  });

  it("B-01 AC-2: today is the hotel's date, not the server's @BKG-INV-004", () => {
    // 22:30 UTC on 1 March is already 2 March in Kyiv (UTC+2).
    const at = new Date(Date.UTC(2027, 2, 1, 22, 30));
    expect(getTodayIn('Europe/Kyiv', at)).toBe('2027-03-02');
    expect(getTodayIn('UTC', at)).toBe('2027-03-01');
  });

  it('rejects a malformed query with a 422 problem that names the field', async () => {
    const app = await testApp();
    // Only check-in is wrong: the rest is valid, so the problem names that one field.
    const response = await app.inject({
      method: 'GET',
      url: '/room-offers?checkIn=tomorrow&checkOut=2027-03-13&guests=2',
    });
    expect(response.statusCode).toBe(422);
    const problem = response.json<{ errors: { field: string }[] }>();
    expect(problem).toMatchObject({
      title: 'ValidationError',
      status: 422,
      detail: 'The request is not valid.',
    });
    expect(problem.errors.map(error => error.field).join()).toContain('checkIn');
  });
});
