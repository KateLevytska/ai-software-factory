// The admin's rooms (UC-20, BKG-RES-003): a room is saved with its photos in one transaction. A new room
// takes its hotel's row `FOR SHARE` (a deletion of the hotel takes it `FOR UPDATE`), a changed room takes
// its own row `FOR UPDATE` (a booking takes it `FOR SHARE`, BKG-INV-002) and then the photos' rows in id
// order, so saves that name the same photo run one after the other.
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import { buildFieldViolation, NotFound } from '../../core/errors.ts';
import { hasLiveHotel, RowLock } from '../../core/hotel-rows.ts';
import { isUuid } from '../../core/ids.ts';
import { buildMoney, parseAmount } from '../../core/money.ts';
import { checkNoOpenBooking } from '../../core/open-bookings.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import { PhotoOwnerKind, listPhotoIdsOfRooms, savePhotosOf } from '../../core/photo-places.ts';
import { RoomCategory } from '../../core/room-category.ts';
import { NO_SUCH_ROOM } from '../../core/room-rows.ts';
import { RuleId } from '../../core/rule-id.ts';
import { runTransaction } from '../../core/transactions.ts';
import { describePhoto } from '../photos/service.ts';
import {
  countRoomRows,
  findRoomRow,
  insertRoomRow,
  listRoomRows,
  lockRoomRow,
  markRoomDeleted,
  updateRoomRow,
  type RoomFields,
  type RoomRow,
} from './repository.ts';
import type { AdminRoom, RoomListQuery, RoomSave } from './schemas.ts';

const NO_SUCH_HOTEL = 'There is no hotel to take this room.';
const ROOM_HAS_OPEN_BOOKINGS =
  'The room has bookings that are not over yet: it can be deleted when they are.';
const TOO_MANY_DECIMALS = 'A price has at most two decimals.';

/** The values of the room's own row, or a 422 naming the price when it has more decimals than money has. */
function buildRoomFields(input: RoomSave): RoomFields {
  const pricePerNight = parseAmount(input.pricePerNight);
  if (pricePerNight === undefined)
    throw buildFieldViolation('pricePerNight', TOO_MANY_DECIMALS, RuleId.BkgRes003);
  return {
    name: input.name.trim(),
    category: input.category,
    roomsCount: input.roomsCount,
    capacity: input.capacity,
    area: input.area,
    features: input.features,
    description: input.description.trim(),
    pricePerNight,
  };
}

/** The room as its form shows it, with its photos' ids in their order. */
const toAdminRoom = (row: RoomRow, photoIds: readonly string[]): AdminRoom => ({
  id: row.id,
  hotelId: row.hotel_id,
  name: row.name,
  category: row.category as RoomCategory,
  roomsCount: row.rooms_count,
  capacity: row.capacity,
  area: row.area,
  features: row.features,
  description: row.description,
  pricePerNight: buildMoney(row.price_per_night),
  photos: photoIds.map(describePhoto),
});

/** The rooms as their forms show them: the photos of all of them are read together. */
async function readRooms(db: Executor, rows: RoomRow[]): Promise<AdminRoom[]> {
  const photos = await listPhotoIdsOfRooms(
    db,
    rows.map(row => row.id)
  );
  return rows.map(row =>
    toAdminRoom(
      row,
      photos.filter(photo => photo.room_id === row.id).map(photo => photo.id)
    )
  );
}

/** The room as its form shows it; a deleted or unknown one is a 404. */
async function readRoom(db: Executor, roomId: string): Promise<AdminRoom> {
  const row = isUuid(roomId) ? await findRoomRow(db, roomId) : undefined;
  if (!row) throw new NotFound(NO_SUCH_ROOM);
  const photos = await listPhotoIdsOfRooms(db, [row.id]);
  return toAdminRoom(
    row,
    photos.map(photo => photo.id)
  );
}

/** One save: the fields and the photos in one transaction, all or none (BKG-RES-003). `write` stores the row and answers its id. */
async function saveRoom(
  deps: Deps,
  input: RoomSave,
  write: (trx: Executor, fields: RoomFields) => Promise<string>
): Promise<AdminRoom> {
  const fields = buildRoomFields(input);
  const saved = await runTransaction(deps.db, async trx => {
    const id = await write(trx, fields);
    const droppedKeys = await savePhotosOf(trx, { kind: PhotoOwnerKind.Room, id }, input.photoIds);
    return { room: await readRoom(trx, id), droppedKeys };
  });
  await Promise.all(saved.droppedKeys.map(key => deps.files.remove(key)));
  return saved.room;
}

export const addRoom = (deps: Deps, hotelId: string, input: RoomSave): Promise<AdminRoom> =>
  saveRoom(deps, input, async (trx, fields) => {
    // Shared: a deletion of the hotel waits for the room or is seen by the save, rooms are added side by side.
    if (!isUuid(hotelId) || !(await hasLiveHotel(trx, hotelId, RowLock.Share)))
      throw new NotFound(NO_SUCH_HOTEL);
    return insertRoomRow(trx, hotelId, fields);
  });

export const changeRoom = (deps: Deps, roomId: string, input: RoomSave): Promise<AdminRoom> =>
  saveRoom(deps, input, async (trx, fields) => {
    if (!isUuid(roomId) || !(await lockRoomRow(trx, roomId))) throw new NotFound(NO_SUCH_ROOM);
    await updateRoomRow(trx, roomId, fields);
    return roomId;
  });

/**
 * Deletes the room (BKG-RES-003). Its row is taken `FOR UPDATE` like a save of it: a booking, which takes it
 * `FOR SHARE`, waits and then finds it gone, and a booking made first is seen by the look for open ones.
 */
export async function removeRoom(deps: Deps, roomId: string): Promise<void> {
  await runTransaction(deps.db, async trx => {
    if (!isUuid(roomId) || !(await lockRoomRow(trx, roomId))) throw new NotFound(NO_SUCH_ROOM);
    const now = deps.clock.now();
    await checkNoOpenBooking(trx, { ids: [roomId], now, message: ROOM_HAS_OPEN_BOOKINGS });
    await markRoomDeleted(trx, roomId, now);
  });
}

export const getRoom = (deps: Deps, roomId: string): Promise<AdminRoom> =>
  readRoom(deps.db, roomId);

/** A page of the hotel's rooms that are not deleted, by name, then by id; an unknown or deleted hotel is a 404. */
export async function listRooms(
  deps: Deps,
  hotelId: string,
  query: RoomListQuery
): Promise<Page<AdminRoom>> {
  if (!isUuid(hotelId) || !(await hasLiveHotel(deps.db, hotelId)))
    throw new NotFound(NO_SUCH_HOTEL);
  return loadPage(readPageRequest(query), {
    list: async window => readRooms(deps.db, await listRoomRows(deps.db, hotelId, window)),
    count: () => countRoomRows(deps.db, hotelId),
  });
}
