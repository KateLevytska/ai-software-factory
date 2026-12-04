import type { APIRequestContext } from '@playwright/test';
import { AccountRole, AccountStatus, createTestUser } from '../support/accounts.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/hotels.ts';
import {
  buildHotelPrefix,
  buildLetterToken,
  createHotel,
  createReceptionist,
  listIds,
  readListPage,
  sendHotelList,
  sendReceptionistList,
  type AdminHotelRow,
  type HotelDesk,
  type ReceptionistView,
} from '../support/hotels.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { buildPhoto, createPhoto, PhotoFormat } from '../support/photos.ts';

const MAX_SIZE = 100;
const PAGE_SIZE = 2;
const HOTELS_MADE = 5;

/** Five hotels of one prefix: A, B, C and two named D, which only their ids tell apart. Returns their ids in the order the list must give. */
async function createOrderedHotels(
  api: APIRequestContext,
  desk: HotelDesk,
  prefix: string
): Promise<string[]> {
  const created = new Map<string, string[]>();
  for (const letter of ['B', 'D', 'A', 'D', 'C']) {
    const hotel = await createHotel(api, desk, { name: `${prefix} ${letter}` });
    created.set(letter, [...(created.get(letter) ?? []), hotel.id].sort());
  }
  return ['A', 'B', 'C', 'D'].flatMap(letter => created.get(letter) ?? []);
}

test('B-09 AC-6: hotels are listed by name, then by id', async ({ api, desk }) => {
  const prefix = buildHotelPrefix();
  const expected = await createOrderedHotels(api, desk, prefix);

  const response = await sendHotelList(api, desk.token, { query: prefix });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<AdminHotelRow>(response);
  expect(listIds(page.items)).toEqual(expected);
  expect(page.total).toBe(HOTELS_MADE);
});

const PAGES = [
  { page: 0, from: 0, to: 2 },
  { page: 1, from: 2, to: 4 },
  { page: 2, from: 4, to: HOTELS_MADE },
];

for (const row of PAGES)
  test(`B-09 AC-6: page ${row.page} of size ${PAGE_SIZE} holds its hotels with the total`, async ({
    api,
    desk,
  }) => {
    const prefix = buildHotelPrefix();
    const expected = await createOrderedHotels(api, desk, prefix);

    const response = await sendHotelList(api, desk.token, {
      query: prefix,
      page: row.page,
      size: PAGE_SIZE,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const page = await readListPage<AdminHotelRow>(response);
    expect(listIds(page.items)).toEqual(expected.slice(row.from, row.to));
    expect([page.total, page.page, page.size]).toEqual([HOTELS_MADE, row.page, PAGE_SIZE]);
  });

test('B-09 AC-6: a page past the end is empty and keeps the total', async ({ api, desk }) => {
  const prefix = buildHotelPrefix();
  await createOrderedHotels(api, desk, prefix);

  const response = await sendHotelList(api, desk.token, {
    query: prefix,
    page: 3,
    size: PAGE_SIZE,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<AdminHotelRow>(response);
  expect(page.items).toEqual([]);
  expect(page.total).toBe(HOTELS_MADE);
});

test('B-09 AC-6: without a size a page holds up to the largest size', async ({ api, desk }) => {
  const prefix = buildHotelPrefix();
  await createOrderedHotels(api, desk, prefix);

  const response = await sendHotelList(api, desk.token, { query: prefix });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<AdminHotelRow>(response);
  expect(page.size).toBe(MAX_SIZE);
  expect(page.items).toHaveLength(HOTELS_MADE);
});

const BAD_PAGING: { name: string; query: Record<string, number>; field: string }[] = [
  { name: 'a size of 0', query: { size: 0 }, field: 'size' },
  {
    name: `a size of ${MAX_SIZE + 1}, one past the largest`,
    query: { size: MAX_SIZE + 1 },
    field: 'size',
  },
  { name: 'a negative page', query: { page: -1 }, field: 'page' },
];

for (const row of BAD_PAGING)
  test(`B-09 AC-6: ${row.name} is answered 422 at ${row.field}`, async ({ api, desk }) => {
    const response = await sendHotelList(api, desk.token, row.query);

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain(row.field);
  });

test(`B-09 AC-6: the largest size, ${MAX_SIZE}, is accepted`, async ({ api, desk }) => {
  const response = await sendHotelList(api, desk.token, { size: MAX_SIZE });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readListPage<AdminHotelRow>(response)).size).toBe(MAX_SIZE);
});

test('B-09 AC-6: a row shows the hotel, its rooms count and its cover photo', async ({
  api,
  desk,
}) => {
  const cover = await createPhoto(api, desk, buildPhoto(PhotoFormat.Png));
  const second = await createPhoto(api, desk, buildPhoto(PhotoFormat.Jpeg));
  const city = `QA ${buildLetterToken()}`;
  const hotel = await createHotel(api, desk, {
    city,
    country: 'Poland',
    stars: 4,
    photoIds: [cover.id, second.id],
  });

  const response = await sendHotelList(api, desk.token, { query: city });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect((await readListPage<AdminHotelRow>(response)).items).toEqual([
    {
      id: hotel.id,
      name: hotel.name,
      city,
      country: 'Poland',
      stars: 4,
      roomsCount: 0,
      photo: cover,
    },
  ]);
});

test('B-09 AC-6: a hotel without photos has a row without a photo', async ({ api, desk }) => {
  const hotel = await createHotel(api, desk);

  const response = await sendHotelList(api, desk.token, { query: hotel.name });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<AdminHotelRow>(response);
  expect(page.items.map(item => item.photo)).toEqual([undefined]);
});

test('B-09 AC-6: the receptionists list holds only the active receptionists, by name, then by id', async ({
  api,
  desk,
}) => {
  const token = buildLetterToken();
  const active: string[] = [];
  for (const letter of ['B', 'C', 'A'])
    active.push((await createReceptionist(api, desk, { lastName: `${token}${letter}` })).id);
  const [second, third, first] = active;
  for (const status of [AccountStatus.Invited, AccountStatus.Blocked, AccountStatus.Archived])
    await createReceptionist(api, desk, { status, lastName: `${token}X` });
  for (const role of [AccountRole.Customer, AccountRole.Admin])
    await createTestUser(api, desk.made, { role, lastName: `${token}Y` });

  const response = await sendReceptionistList(api, desk.token, { query: token });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<ReceptionistView>(response);
  expect(listIds(page.items)).toEqual([first, second, third]);
  expect(page.total).toBe(active.length);
});

const RECEPTIONIST_PAGES = [
  { page: 0, from: 0, to: 2 },
  { page: 1, from: 2, to: 3 },
];

for (const row of RECEPTIONIST_PAGES)
  test(`B-09 AC-6: page ${row.page} of the receptionists holds its receptionists with the total`, async ({
    api,
    desk,
  }) => {
    const token = buildLetterToken();
    const ids: string[] = [];
    for (const letter of ['A', 'B', 'C'])
      ids.push((await createReceptionist(api, desk, { lastName: `${token}${letter}` })).id);

    const response = await sendReceptionistList(api, desk.token, {
      query: token,
      page: row.page,
      size: PAGE_SIZE,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const page = await readListPage<ReceptionistView>(response);
    expect(listIds(page.items)).toEqual(ids.slice(row.from, row.to));
    expect([page.total, page.page, page.size]).toEqual([ids.length, row.page, PAGE_SIZE]);
  });

test('B-09 AC-6: a receptionist is listed with the hotels they serve', async ({ api, desk }) => {
  const receptionist = await createReceptionist(api, desk);
  const hotel = await createHotel(api, desk, { receptionistIds: [receptionist.id] });

  const response = await sendReceptionistList(api, desk.token, { query: receptionist.email });

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = await readListPage<ReceptionistView>(response);
  expect(page.items).toHaveLength(1);
  expect(page.items[0]).toMatchObject({
    id: receptionist.id,
    email: receptionist.email,
    hotelIds: [hotel.id],
  });
});

for (const size of [0, MAX_SIZE + 1])
  test(`B-09 AC-6: a receptionists page of size ${size} is answered 422 at size`, async ({
    api,
    desk,
  }) => {
    const response = await sendReceptionistList(api, desk.token, { size });

    expect(response.status()).toBe(HttpStatus.Unprocessable);
    expect(listProblemFields(await readProblem(response))).toContain('size');
  });
