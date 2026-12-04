import { test as withRooms } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  createOwnedHotel,
  createRoom,
  hasFieldProblem,
  sendRoomList,
  type AdminRoom,
  type AdminRoomPage,
  type Caller,
} from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';

const test = withRooms;

const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 100;
const SAME_NAME = 'QA Room B';
const ROOM_NAMES = ['QA Room C', 'QA Room A', SAME_NAME, SAME_NAME, 'QA Room D'];
const SORTED_NAMES = ['QA Room A', SAME_NAME, SAME_NAME, 'QA Room C', 'QA Room D'];

interface PageRow {
  name: string;
  page: number;
  expectedNames: string[];
}

const PAGE_ROWS: PageRow[] = [
  { name: 'the first page', page: 0, expectedNames: SORTED_NAMES.slice(0, 2) },
  { name: 'the second page', page: 1, expectedNames: SORTED_NAMES.slice(2, 4) },
  { name: 'the last page, with the rest', page: 2, expectedNames: SORTED_NAMES.slice(4) },
  { name: 'a page past the end, empty', page: 3, expectedNames: [] },
];

async function createNamedRooms(admin: Caller, hotelId: string): Promise<AdminRoom[]> {
  const rooms: AdminRoom[] = [];
  for (const name of ROOM_NAMES) rooms.push(await createRoom(admin, hotelId, { name }));
  return rooms;
}

function listNames(rooms: AdminRoom[]): string[] {
  return rooms.map(room => room.name);
}

test('B-10 AC-3: the rooms are listed by name, then by id @BKG-RES-003', async ({
  admin,
  hotel,
}) => {
  const created = await createNamedRooms(admin, hotel.id);
  const sameName = created.filter(room => room.name === SAME_NAME).map(room => room.id);

  const response = await sendRoomList(admin, hotel.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = (await response.json()) as AdminRoomPage;
  expect(listNames(page.items)).toEqual(SORTED_NAMES);
  expect(page.items.filter(room => room.name === SAME_NAME).map(room => room.id)).toEqual(
    [...sameName].sort()
  );
});

for (const row of PAGE_ROWS) {
  test(`B-10 AC-3: ${row.name} of two rooms comes with the total of all`, async ({
    admin,
    hotel,
  }) => {
    await createNamedRooms(admin, hotel.id);

    const response = await sendRoomList(admin, hotel.id, { page: row.page, size: 2 });

    expect(response.status()).toBe(HttpStatus.Ok);
    const page = (await response.json()) as AdminRoomPage;
    expect(listNames(page.items)).toEqual(row.expectedNames);
    expect([page.total, page.page, page.size]).toEqual([ROOM_NAMES.length, row.page, 2]);
  });
}

test('B-10 AC-3: without a size the page is the default one', async ({ admin, hotel }) => {
  await createNamedRooms(admin, hotel.id);

  const response = await sendRoomList(admin, hotel.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = (await response.json()) as AdminRoomPage;
  expect([page.size, page.page, page.total]).toEqual([DEFAULT_PAGE_SIZE, 0, ROOM_NAMES.length]);
});

test('B-10 AC-3: a hotel without rooms has an empty list with the total 0', async ({
  admin,
  hotel,
}) => {
  const response = await sendRoomList(admin, hotel.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = (await response.json()) as AdminRoomPage;
  expect(page.items).toEqual([]);
  expect(page.total).toBe(0);
});

test('B-10 AC-3: only the rooms of the asked hotel are listed', async ({ admin, hotel, made }) => {
  const other = await createOwnedHotel(admin, made);
  const own = await createRoom(admin, hotel.id);
  await createRoom(admin, other.id);

  const response = await sendRoomList(admin, hotel.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  const page = (await response.json()) as AdminRoomPage;
  expect(page.items.map(room => room.id)).toEqual([own.id]);
  expect(page.total).toBe(1);
});

test('B-10 AC-3: a page of the largest size is accepted', async ({ admin, hotel }) => {
  const response = await sendRoomList(admin, hotel.id, { size: MAX_PAGE_SIZE });

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(((await response.json()) as AdminRoomPage).size).toBe(MAX_PAGE_SIZE);
});

test('B-10 AC-3: a page one larger than the largest size is refused at size', async ({
  admin,
  hotel,
}) => {
  const response = await sendRoomList(admin, hotel.id, { size: MAX_PAGE_SIZE + 1 });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(hasFieldProblem(await readProblem(response), 'size')).toBe(true);
});

test('B-10 AC-3: a size of 0 is refused at size', async ({ admin, hotel }) => {
  const response = await sendRoomList(admin, hotel.id, { size: 0 });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(hasFieldProblem(await readProblem(response), 'size')).toBe(true);
});

test('B-10 AC-3: a negative page is refused at page', async ({ admin, hotel }) => {
  const response = await sendRoomList(admin, hotel.id, { page: -1 });

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  expect(hasFieldProblem(await readProblem(response), 'page')).toBe(true);
});
