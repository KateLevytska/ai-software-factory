// Verifies B-02: POST /bookings.
import { expect, test } from '../support/fixtures.ts';
import { RuleId } from '../support/rule-id.ts';
import { buildStay } from '../support/dates.ts';

test('B-02 AC-1: books a free room as CONFIRMED with the total for the stay @BKG-LC-001', async ({
  api,
  customer,
  freeRoom,
}) => {
  const dates = buildStay({ fromToday: 100, nights: 3 });

  const response = await api.post('bookings', {
    headers: customer.headers,
    data: { roomId: freeRoom.roomId, guests: 2, ...dates },
  });

  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({
    roomId: freeRoom.roomId,
    ...dates,
    status: 'CONFIRMED',
    total: '360.00',
  });
});

test('B-02 AC-1: booking requires a signed-in customer', async ({ api, freeRoom }) => {
  const response = await api.post('bookings', {
    data: { roomId: freeRoom.roomId, guests: 1, ...buildStay({ fromToday: 101, nights: 1 }) },
  });
  expect(response.status()).toBe(401);
});

test('B-02 AC-2: an overlapping stay is rejected @BKG-INV-001', async ({
  api,
  customer,
  freeRoom,
}) => {
  const first = await api.post('bookings', {
    headers: customer.headers,
    data: { roomId: freeRoom.roomId, guests: 2, ...buildStay({ fromToday: 110, nights: 3 }) },
  });
  expect(first.status()).toBe(201);

  const second = await api.post('bookings', {
    headers: customer.headers,
    data: { roomId: freeRoom.roomId, guests: 2, ...buildStay({ fromToday: 112, nights: 2 }) },
  });

  expect(second.status()).toBe(409);
  expect(await second.json()).toMatchObject({ status: 409, rule: RuleId.BkgInv001 });
});

test('B-02 AC-2: two parallel bookings of the same stay — exactly one succeeds @BKG-INV-001', async ({
  api,
  customer,
  freeRoom,
}) => {
  const data = { roomId: freeRoom.roomId, guests: 2, ...buildStay({ fromToday: 120, nights: 2 }) };

  const responses = await Promise.all(
    Array.from({ length: 5 }, () => api.post('bookings', { headers: customer.headers, data }))
  );

  expect(responses.map(response => response.status()).sort()).toEqual([201, 409, 409, 409, 409]);
  const refused = responses.find(response => response.status() === 409);
  expect(await refused?.json()).toMatchObject({ rule: RuleId.BkgInv001 });
});

test('B-02 AC-3: more guests than the room takes is rejected @BKG-INV-002', async ({
  api,
  customer,
  freeRoom,
}) => {
  const response = await api.post('bookings', {
    headers: customer.headers,
    data: {
      roomId: freeRoom.roomId,
      guests: freeRoom.capacity + 1,
      ...buildStay({ fromToday: 130, nights: 1 }),
    },
  });

  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({ rule: RuleId.BkgInv002 });
});
