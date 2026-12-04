// Room offers for a stay (scenario S-01) and room lookup for other features.
import type { Deps } from '../../core/deps.ts';
import { NotFound } from '../../core/errors.ts';
import { checkStay } from '../../core/stays.ts';
import {
  deleteRooms,
  findById,
  findFree,
  insertRoom,
  listMarkedRoomIds,
  type RoomRow,
} from './repository.ts';
import type {
  CleanupRequest,
  CleanupResult,
  RoomOffer,
  RoomOfferQuery,
  RoomRequest,
} from './schemas.ts';

export interface Room {
  readonly id: string;
  readonly roomType: string;
  readonly capacity: number;
  /** Decimal string, e.g. "120.00". */
  readonly pricePerNight: string;
}

/** The mark of test data the sweep deletes: rooms the QA helpers make are named "QA …" (QA-DATA-07). */
const TEST_NAME_PREFIX = 'QA ';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toRoom = (row: RoomRow): Room => ({
  id: row.id,
  roomType: row.room_type,
  capacity: row.capacity,
  pricePerNight: row.price_per_night,
});

const toOffer = (room: Room, currency: string): RoomOffer => ({
  roomId: room.id,
  roomType: room.roomType,
  capacity: room.capacity,
  pricePerNight: Number(room.pricePerNight),
  currency,
});

/** Limits of a stay for this hotel today (BKG-INV-003 settings, BKG-INV-004 zone). */
export function readStayLimits(deps: Deps): {
  today: string;
  maxAdvanceDays: number;
  maxNights: number;
} {
  return {
    today: deps.clock.today(deps.config.hotelZone),
    maxAdvanceDays: deps.config.maxAdvanceDays,
    maxNights: deps.config.maxNights,
  };
}

export async function listOffers(deps: Deps, query: RoomOfferQuery): Promise<RoomOffer[]> {
  checkStay(query.checkIn, query.checkOut, readStayLimits(deps));
  const rows = await findFree(deps.db, query, query.guests);
  return rows.map(row => toOffer(toRoom(row), deps.config.currency));
}

export async function getRoom(deps: Deps, id: string): Promise<Room> {
  const row = UUID.test(id) ? await findById(deps.db, id) : undefined;
  if (!row) throw new NotFound(`Room ${id} does not exist.`);
  return toRoom(row);
}

export async function createRoom(deps: Deps, input: RoomRequest): Promise<RoomOffer> {
  const row = await insertRoom(deps.db, {
    room_type: input.roomType,
    capacity: input.capacity,
    price_per_night: input.pricePerNight,
  });
  return toOffer(toRoom(row), deps.config.currency);
}

/** Deletes for good the rooms a test made, with their bookings (QA-DATA-07). */
export function deleteTestData(deps: Deps, request: CleanupRequest): Promise<CleanupResult> {
  return deps.db.transaction().execute(trx => deleteRooms(trx, request.rooms ?? []));
}

/** Deletes every room marked as test data, with its bookings; unmarked rooms stay (QA-DATA-07). */
export function deleteLeftoverTestData(deps: Deps): Promise<CleanupResult> {
  return deps.db.transaction().execute(async trx => {
    const marked = await listMarkedRoomIds(trx, TEST_NAME_PREFIX);
    return deleteRooms(
      trx,
      marked.map(room => room.id)
    );
  });
}
