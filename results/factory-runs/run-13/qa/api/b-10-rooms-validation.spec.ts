import { test as withRooms } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildRoomSave,
  createRoom,
  hasFieldProblem,
  readRoomsSnapshot,
  ROOM_REQUESTS,
  sendRoomCreate,
  type AdminRoom,
  type RoomSave,
} from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const test = withRooms;

const DESCRIPTION_LIMIT = PRODUCT_CONFIG.domain.resources.unitDescriptionMaxLength;
const WRITES = ROOM_REQUESTS.filter(request => request.writes);

function omitField(body: RoomSave, field: keyof RoomSave): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...body };
  delete copy[field];
  return copy;
}

interface RefusedRow {
  name: string;
  field: string;
  tag: string;
  build: () => unknown;
}

const REFUSED_ROWS: RefusedRow[] = [
  {
    name: 'a missing capacity',
    field: 'capacity',
    tag: '@BKG-INV-002',
    build: () => omitField(buildRoomSave(), 'capacity'),
  },
  {
    name: 'a capacity of 0',
    field: 'capacity',
    tag: '@BKG-INV-002',
    build: () => buildRoomSave({ capacity: 0 }),
  },
  {
    name: 'a price of 0',
    field: 'pricePerNight',
    tag: '@BKG-RES-003',
    build: () => buildRoomSave({ pricePerNight: 0 }),
  },
  {
    name: 'a price with three decimals',
    field: 'pricePerNight',
    tag: '@BKG-RES-003',
    build: () => buildRoomSave({ pricePerNight: 10.005 }),
  },
  {
    name: 'a number of rooms of 0',
    field: 'roomsCount',
    tag: '@BKG-RES-003',
    build: () => buildRoomSave({ roomsCount: 0 }),
  },
  {
    name: 'a category outside its list',
    field: 'category',
    tag: '@BKG-RES-003',
    build: () => buildRoomSave({ category: 'PENTHOUSE' }),
  },
  {
    name: 'a feature outside its list',
    field: 'features',
    tag: '@BKG-RES-003',
    build: () => buildRoomSave({ features: ['jacuzzi'] }),
  },
  {
    name: 'a description one character too long',
    field: 'description',
    tag: '@BKG-RES-001',
    build: () => buildRoomSave({ description: 'd'.repeat(DESCRIPTION_LIMIT + 1) }),
  },
  {
    name: 'a missing name',
    field: 'name',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'name'),
  },
  {
    name: 'a missing category',
    field: 'category',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'category'),
  },
  {
    name: 'a missing number of rooms',
    field: 'roomsCount',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'roomsCount'),
  },
  {
    name: 'a missing area',
    field: 'area',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'area'),
  },
  {
    name: 'missing features',
    field: 'features',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'features'),
  },
  {
    name: 'a missing description',
    field: 'description',
    tag: '@BKG-RES-001',
    build: () => omitField(buildRoomSave(), 'description'),
  },
  {
    name: 'a missing price',
    field: 'pricePerNight',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'pricePerNight'),
  },
  {
    name: 'missing photoIds',
    field: 'photoIds',
    tag: '@BKG-RES-003',
    build: () => omitField(buildRoomSave(), 'photoIds'),
  },
];

for (const request of WRITES) {
  for (const row of REFUSED_ROWS) {
    test(`B-10 AC-2: ${request.label} with ${row.name} is refused at ${row.field} and nothing is saved ${row.tag}`, async ({
      admin,
      hotel,
    }) => {
      const room = await createRoom(admin, hotel.id);
      const ids = { hotelId: hotel.id, roomId: room.id };
      const before = await readRoomsSnapshot(admin, ids);

      const response = await request.send(admin, ids, row.build());

      expect(response.status()).toBe(HttpStatus.Unprocessable);
      expect(hasFieldProblem(await readProblem(response), row.field)).toBe(true);
      expect(await readRoomsSnapshot(admin, ids)).toEqual(before);
    });
  }
}

test('B-10 AC-2: a capacity of 1 is accepted @BKG-INV-002', async ({ admin, hotel }) => {
  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ capacity: 1 }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as AdminRoom).capacity).toBe(1);
});

test('B-10 AC-2: one room is accepted @BKG-RES-003', async ({ admin, hotel }) => {
  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ roomsCount: 1 }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as AdminRoom).roomsCount).toBe(1);
});

test('B-10 AC-2: the smallest price, 0.01, is accepted @BKG-RES-003', async ({ admin, hotel }) => {
  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ pricePerNight: 0.01 }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as AdminRoom).pricePerNight.amount).toBe(0.01);
});

test('B-10 AC-2: a description of exactly the limit is accepted @BKG-RES-001', async ({
  admin,
  hotel,
}) => {
  const description = 'd'.repeat(DESCRIPTION_LIMIT);

  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ description }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect(((await response.json()) as AdminRoom).description).toBe(description);
});

test('B-10 AC-2: every feature of the closed list is accepted @BKG-RES-003', async ({
  admin,
  hotel,
}) => {
  const features = [...PRODUCT_CONFIG.domain.roomFeatures];

  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ features }));

  expect(response.status()).toBe(HttpStatus.Created);
  expect([...((await response.json()) as AdminRoom).features].sort()).toEqual([...features].sort());
});
