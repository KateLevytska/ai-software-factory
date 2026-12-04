import { test } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  createHotelWithBookings,
  MAX_POPULAR_LIMIT,
  sendPopularHotels,
} from '../support/popular.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';

const SMALLEST_LIMIT = 1;
const TWO = 2;
const WRONG_LIMITS = [
  { label: 'zero', value: '0' },
  { label: 'one past the biggest', value: String(MAX_POPULAR_LIMIT + 1) },
  { label: 'negative', value: '-1' },
  { label: 'far past the biggest', value: '100' },
  { label: 'a word', value: 'many' },
  { label: 'a fraction', value: '1.5' },
];

test('B-13 AC-3: a limit of 1 answers exactly one hotel @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  await createHotelWithBookings(admin, made, { count: 1 });
  await createHotelWithBookings(admin, made, { count: 1 });

  const response = await sendPopularHotels(api, { limit: SMALLEST_LIMIT });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as { items: unknown[] }).items).toHaveLength(SMALLEST_LIMIT);
});

test('B-13 AC-3: a limit of 2 answers exactly two hotels @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  await createHotelWithBookings(admin, made, { count: 1 });
  await createHotelWithBookings(admin, made, { count: 1 });
  await createHotelWithBookings(admin, made, { count: 1 });

  const response = await sendPopularHotels(api, { limit: TWO });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as { items: unknown[] }).items).toHaveLength(TWO);
});

test('B-13 AC-3: the biggest limit of 12 answers twelve hotels @BKG-HOME-001', async ({
  api,
  admin,
  made,
}) => {
  test.setTimeout(60_000);
  for (let index = 0; index < MAX_POPULAR_LIMIT; index++)
    await createHotelWithBookings(admin, made, { count: 1 });

  const response = await sendPopularHotels(api, { limit: MAX_POPULAR_LIMIT });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as { items: unknown[] }).items).toHaveLength(MAX_POPULAR_LIMIT);
});

for (const row of WRONG_LIMITS) {
  test(`B-13 AC-3: a limit that is ${row.label} is answered 422 at limit @BKG-HOME-001`, async ({
    api,
  }) => {
    const response = await sendPopularHotels(api, { limit: row.value });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toEqual(['limit']);
  });
}
