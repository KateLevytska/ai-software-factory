import { generateUnknownId } from '../support/accounts.ts';
import { test as withRooms } from '../support/fixtures/rooms.ts';
import { expect } from '../support/fixtures.ts';
import {
  buildRoomSave,
  createRoom,
  expectRoomList,
  readRoom,
  sendRoomCreate,
  sendRoomList,
  sendRoomRead,
  sendRoomUpdate,
  type AdminRoom,
  RoomCategory,
} from '../support/hotels.ts';
import { hasStatus, HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';

const test = withRooms;

const CURRENCY = PRODUCT_CONFIG.identity.currency;

function listPhotoIds(room: AdminRoom): string[] {
  return room.photos.map(photo => photo.id);
}

test('B-10 AC-1: adding a room answers 201 with the saved fields @BKG-RES-001', async ({
  admin,
  hotel,
}) => {
  const body = buildRoomSave({ category: RoomCategory.Suite, roomsCount: 2, capacity: 4 });

  const response = await sendRoomCreate(admin, hotel.id, body);

  expect(response.status()).toBe(HttpStatus.Created);
  const room = (await response.json()) as AdminRoom;
  expect(room.id).toBeTruthy();
  expect(room.hotelId).toBe(hotel.id);
  expect(room.name).toBe(body.name);
  expect(room.category).toBe('SUITE');
  expect(room.roomsCount).toBe(2);
  expect(room.capacity).toBe(4);
  expect(room.area).toBe(body.area);
  expect([...room.features].sort()).toEqual([...body.features].sort());
  expect(room.description).toBe(body.description);
});

test('B-10 AC-1: the photos are saved in the order they were sent @BKG-RES-003', async ({
  admin,
  hotel,
  createFreePhotoId,
}) => {
  const first = await createFreePhotoId();
  const second = await createFreePhotoId();
  const third = await createFreePhotoId();
  const order = [third, first, second];

  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ photoIds: order }));

  expect(response.status()).toBe(HttpStatus.Created);
  const room = (await response.json()) as AdminRoom;
  expect(listPhotoIds(room)).toEqual(order);
  const read = await readRoom(admin, room.id);
  expect(listPhotoIds(read)).toEqual(order);
});

test('B-10 AC-1: reading a room returns the saved values and the price in the product currency @BKG-RES-001', async ({
  admin,
  hotel,
}) => {
  const body = buildRoomSave({ pricePerNight: 1234.5, description: '' });
  const created = await createRoom(admin, hotel.id, body);

  const response = await sendRoomRead(admin, created.id);

  expect(response.status()).toBe(HttpStatus.Ok);
  const room = (await response.json()) as AdminRoom;
  expect(room).toEqual(created);
  expect(room.pricePerNight).toEqual({ amount: 1234.5, currency: CURRENCY });
  expect(room.name).toBe(body.name);
  expect(room.description).toBe('');
});

test('B-10 AC-1: saving a changed room keeps its id and returns the new values @BKG-RES-003', async ({
  admin,
  hotel,
}) => {
  const created = await createRoom(admin, hotel.id, { capacity: 2 });
  const changed = buildRoomSave({
    category: RoomCategory.Single,
    roomsCount: 3,
    capacity: 1,
    area: created.area + 15,
    pricePerNight: 999.99,
    description: 'Changed',
    features: [],
  });

  const response = await sendRoomUpdate(admin, created.id, changed);

  expect(response.status()).toBe(HttpStatus.Ok);
  const saved = (await response.json()) as AdminRoom;
  expect(saved.id).toBe(created.id);
  expect(saved.hotelId).toBe(hotel.id);
  expect(saved.name).toBe(changed.name);
  expect(saved.category).toBe('SINGLE');
  expect(saved.roomsCount).toBe(3);
  expect(saved.capacity).toBe(1);
  expect(saved.area).toBe(changed.area);
  expect(saved.area).not.toBe(created.area);
  expect(saved.pricePerNight).toEqual({ amount: 999.99, currency: CURRENCY });
  const read = await readRoom(admin, created.id);
  expect(read).toEqual(saved);
  expect(read.area).toBe(changed.area);
  expect(read.description).toBe('Changed');
  expect(read.features).toEqual([]);
});

test('B-10 AC-1: saving reorders the photos and drops the one left out @BKG-RES-003', async ({
  admin,
  hotel,
  createFreePhotoId,
}) => {
  const [first, second, third] = [
    await createFreePhotoId(),
    await createFreePhotoId(),
    await createFreePhotoId(),
  ];
  const created = await createRoom(admin, hotel.id, { photoIds: [first, second, third] });
  const reorder = buildRoomSave({ photoIds: [third, first] });

  const response = await sendRoomUpdate(admin, created.id, reorder);

  expect(response.status()).toBe(HttpStatus.Ok);
  const read = await readRoom(admin, created.id);
  expect(listPhotoIds(read)).toEqual([third, first]);
});

test('B-10 AC-1: adding a room to an unknown hotel is 404', async ({ admin }) => {
  const response = await sendRoomCreate(admin, generateUnknownId(), buildRoomSave());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-10 AC-1: reading an unknown room is 404', async ({ admin }) => {
  const response = await sendRoomRead(admin, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-10 AC-1: saving an unknown room is 404', async ({ admin }) => {
  const response = await sendRoomUpdate(admin, generateUnknownId(), buildRoomSave());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-10 AC-1: listing the rooms of an unknown hotel is 404', async ({ admin }) => {
  const response = await sendRoomList(admin, generateUnknownId());

  expect(response.status()).toBe(HttpStatus.NotFound);
  expect((await readProblem(response)).status).toBe(HttpStatus.NotFound);
});

test('B-10 AC-1: a photo that does not exist is refused at photoIds and the room is not saved @BKG-RES-003', async ({
  admin,
  hotel,
}) => {
  const response = await sendRoomCreate(
    admin,
    hotel.id,
    buildRoomSave({ photoIds: [generateUnknownId()] })
  );

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(listProblemFields(problem)).toContain('photoIds');
  expect((await expectRoomList(admin, hotel.id)).total).toBe(0);
});

test('B-10 AC-1: a photo another room holds is refused at photoIds and the room is not saved @BKG-RES-003', async ({
  admin,
  hotel,
  createFreePhotoId,
}) => {
  const photoId = await createFreePhotoId();
  await createRoom(admin, hotel.id, { photoIds: [photoId] });

  const response = await sendRoomCreate(admin, hotel.id, buildRoomSave({ photoIds: [photoId] }));

  expect(response.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(response);
  expect(listProblemFields(problem)).toContain('photoIds');
  expect((await expectRoomList(admin, hotel.id)).total).toBe(1);
});

test('B-10 AC-1: two saves of the same free photo at once give one room and one refusal @BKG-RES-003', async ({
  admin,
  hotel,
  createFreePhotoId,
}) => {
  test.setTimeout(30_000);
  const photoId = await createFreePhotoId();
  const body = buildRoomSave({ photoIds: [photoId] });

  const responses = await Promise.all([
    sendRoomCreate(admin, hotel.id, { ...body, name: `${body.name} a` }),
    sendRoomCreate(admin, hotel.id, { ...body, name: `${body.name} b` }),
  ]);

  expect(responses.map(response => response.status()).sort()).toEqual([
    HttpStatus.Created,
    HttpStatus.Unprocessable,
  ]);
  const refused = responses.find(response => hasStatus(response, HttpStatus.Unprocessable));
  if (!refused) throw new Error('neither save was refused');
  const problem = await readProblem(refused);
  expect(listProblemFields(problem)).toContain('photoIds');
  expect((await expectRoomList(admin, hotel.id)).total).toBe(1);
});
