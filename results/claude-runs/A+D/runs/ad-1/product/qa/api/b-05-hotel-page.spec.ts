import { type Listed, readBody } from '../support/body.ts';
import { randomUUID } from 'node:crypto';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { listProblemFields, readProblem } from '../support/problem.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-05 AC-1: a hotel’s details are read by a visitor @BKG-RES-001', async ({ api, hotel }) => {
  const response = await api.get(`hotels/${hotel.id}`);
  expect(response.status()).toBe(200);
  expect(await readBody(response)).toMatchObject({ id: hotel.id, name: hotel.name, score: null });
});

test('B-05 AC-1: an unknown hotel is 404 @BKG-RES-001', async ({ api }) => {
  const response = await api.get(`hotels/${randomUUID()}`);
  expect(response.status()).toBe(404);
  expect((await readProblem(response)).status).toBe(404);
});

test('B-05 AC-2: a free room is offered with its price per night and for the stay @BKG-RES-001', async ({
  api,
  hotel,
  room,
}) => {
  const stay = buildStay({ fromToday: 30, nights: 3 });
  const response = await api.get(`hotels/${hotel.id}/room-offers`, {
    params: { ...stay, guests: 2 },
  });
  expect(response.status()).toBe(200);
  const [offer] = (await readBody<Listed>(response)).items;
  expect(offer).toMatchObject({ roomId: room.id, nights: 3, pricePerNight: room.pricePerNight });
  expect(offer?.['totalPrice']).toBe((Number(room.pricePerNight) * 3).toFixed(2));
});

test('B-05 AC-2: a room smaller than the party is not offered @BKG-INV-002', async ({
  api,
  hotel,
  room,
}) => {
  const stay = buildStay({ fromToday: 30, nights: 3 });
  const response = await api.get(`hotels/${hotel.id}/room-offers`, {
    params: { ...stay, guests: room.capacity + 1 },
  });
  expect(response.status()).toBe(200);
  expect((await readBody<Listed>(response)).items).toEqual([]);
});

test('B-05 AC-4: a stay that starts before today is refused @BKG-INV-003', async ({
  api,
  hotel,
}) => {
  const stay = buildStay({ fromToday: -1, nights: 2 });
  const response = await api.get(`hotels/${hotel.id}/room-offers`, {
    params: { ...stay, guests: 1 },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgInv003);
});

test('B-05 AC-4: a stay one night longer than the longest is refused @BKG-INV-003', async ({
  api,
  hotel,
}) => {
  const stay = buildStay({ fromToday: 1, nights: PRODUCT_CONFIG.domain.stay.maxNights + 1 });
  const response = await api.get(`hotels/${hotel.id}/room-offers`, {
    params: { ...stay, guests: 1 },
  });
  expect(response.status()).toBe(422);
  expect(await listProblemFields(response)).toContain('checkOut');
});
