// The admin's hotels and rooms (BKG-RES-003): one save writes a record, its receptionists and its
// photos together or nothing (DEF-FORM-03); a record a booking not yet over holds is never deleted.
import type { Deps } from '../../core/deps.ts';
import { isKnownTimeZone } from '../../core/dates.ts';
import { Conflict, FieldViolation, NotFound } from '../../core/errors.ts';
import { buildFileUrl } from '../../core/file-url.ts';
import { HotelsPerReceptionist, NOT_FOUND_TEXTS } from '../../core/hotel.ts';
import { isShortMapLink, parseMapCoordinates, type Coordinates } from '../../core/map-link.ts';
import { formatMoney } from '../../core/money.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import { runTransaction } from '../../core/transactions.ts';
import { checkUploadedPhotos } from '../uploads/service.ts';
import {
  countRooms,
  deleteHotelRow,
  deleteRoomRow,
  findHotelRow,
  findRoomRow,
  hasBookingsNotOver,
  insertHotel,
  insertRoom,
  listActiveReceptionists,
  listAssignments,
  listHotelRows,
  listPhotoKeys,
  listRoomRows,
  replaceAssignments,
  replaceHotelPhotos,
  replaceRoomPhotos,
  updateHotel,
  updateRoom,
  type AdminHotelRow,
  type PhotoTable,
  type AdminRoomRow,
} from './repository.ts';
import type { AdminHotel, AdminRoom, HotelInput, Photo, RoomInput } from './schemas.ts';

const HOTEL_PHOTOS: PhotoTable = 'hotel_photos';
const ROOM_PHOTOS: PhotoTable = 'room_photos';

const TEXTS = {
  unknownZone: 'Choose a time zone from the list.',
  unreadableLink:
    'Paste the link of the place from Google Maps (google.com/maps/… or maps.app.goo.gl/…).',
  notReceptionist: 'Choose active receptionists only.',
  otherHotel: 'A receptionist works at one hotel; this one already has a hotel.',
  bookingsNotOver: 'Bookings not yet over keep it; it can be deleted once they are over.',
} as const;

/** The coordinates of the pasted Google Maps link; a short link is followed once (DEF-FORM-02). */
async function readCoordinates(deps: Deps, link: string | null): Promise<Coordinates | null> {
  if (!link) return null;
  const target = isShortMapLink(link) ? await deps.resolveShortLink(link) : link;
  const coordinates = target ? parseMapCoordinates(target) : null;
  if (!coordinates) throw new FieldViolation('mapLink', TEXTS.unreadableLink, RuleId.BkgRes003);
  return coordinates;
}

/** Only active receptionists; with one hotel each, none working at another hotel (BKG-STAFF-001). */
async function checkReceptionists(
  deps: Deps,
  hotelId: string | null,
  ids: readonly string[]
): Promise<void> {
  const found = await listActiveReceptionists(deps.db, ids);
  if (found.length !== ids.length)
    throw new FieldViolation('receptionistIds', TEXTS.notReceptionist, RuleId.BkgStaff001);
  const onlyOne = [String(HotelsPerReceptionist.One)].includes(
    PRODUCT_CONFIG.domain.staff.hotelsPerReceptionist
  );
  const elsewhere = found.some(receptionist =>
    receptionist.hotelIds.some(assigned => assigned !== hotelId)
  );
  if (onlyOne && elsewhere)
    throw new FieldViolation('receptionistIds', TEXTS.otherHotel, RuleId.BkgStaff001);
}

async function checkHotelInput(
  deps: Deps,
  hotelId: string | null,
  input: HotelInput
): Promise<Coordinates | null> {
  if (!isKnownTimeZone(input.timeZone))
    throw new FieldViolation('timeZone', TEXTS.unknownZone, RuleId.BkgRes003);
  await checkReceptionists(deps, hotelId, input.receptionistIds);
  await checkUploadedPhotos(deps, input.photos, 'photos');
  return readCoordinates(deps, input.mapLink);
}

const toPhotos = (deps: Deps, keys: readonly string[]): Photo[] =>
  keys.map(key => ({ key, url: buildFileUrl(deps.config.publicUrl, key) }));

async function toAdminHotels(deps: Deps, rows: readonly AdminHotelRow[]): Promise<AdminHotel[]> {
  const ids = rows.map(row => row.id);
  const [photos, assignments, rooms] = await Promise.all([
    listPhotoKeys(deps.db, { table: HOTEL_PHOTOS, ids }),
    listAssignments(deps.db, ids),
    countRooms(deps.db, ids),
  ]);
  return rows.map(row => ({
    id: row.id,
    name: row.name,
    city: row.city,
    country: row.country,
    stars: row.stars,
    description: row.description,
    amenities: row.amenities as AdminHotel['amenities'],
    timeZone: row.time_zone,
    checkInTime: row.check_in_time,
    mapLink: row.map_link,
    latitude: row.latitude,
    longitude: row.longitude,
    receptionistIds: assignments.get(row.id) ?? [],
    photos: toPhotos(deps, photos.get(row.id) ?? []),
    roomCount: rooms.get(row.id) ?? 0,
  }));
}

async function toAdminRooms(deps: Deps, rows: readonly AdminRoomRow[]): Promise<AdminRoom[]> {
  const photos = await listPhotoKeys(deps.db, { table: ROOM_PHOTOS, ids: rows.map(row => row.id) });
  return rows.map(row => ({
    id: row.id,
    hotelId: row.hotel_id,
    name: row.name,
    category: row.category,
    rooms: row.rooms,
    capacity: row.capacity,
    size: row.size_m2,
    features: row.features as AdminRoom['features'],
    description: row.description,
    pricePerNight: formatMoney(row.price_per_night),
    currency: PRODUCT_CONFIG.identity.currency,
    photos: toPhotos(deps, photos.get(row.id) ?? []),
  }));
}

export async function listAdminHotels(deps: Deps): Promise<AdminHotel[]> {
  return toAdminHotels(deps, await listHotelRows(deps.db));
}

async function readHotelRow(deps: Deps, id: string): Promise<AdminHotelRow> {
  const row = await findHotelRow(deps.db, id);
  if (!row) throw new NotFound(NOT_FOUND_TEXTS.hotel, RuleId.BkgRes003);
  return row;
}

export async function readAdminHotel(deps: Deps, id: string): Promise<AdminHotel> {
  const [hotel] = await toAdminHotels(deps, [await readHotelRow(deps, id)]);
  if (!hotel) throw new NotFound(NOT_FOUND_TEXTS.hotel, RuleId.BkgRes003);
  return hotel;
}

const toHotelColumns = (input: HotelInput, coordinates: Coordinates | null) => ({
  name: input.name,
  city: input.city,
  country: input.country,
  stars: input.stars,
  description: input.description,
  amenities: input.amenities,
  time_zone: input.timeZone,
  check_in_time: input.checkInTime,
  map_link: input.mapLink,
  latitude: coordinates?.latitude ?? null,
  longitude: coordinates?.longitude ?? null,
});

/** Saves a hotel: one save for the fields, the receptionists and the photos (DEF-FORM-03). */
export async function saveHotel(
  deps: Deps,
  save: { id: string | null; input: HotelInput }
): Promise<AdminHotel> {
  if (save.id) await readHotelRow(deps, save.id);
  const coordinates = await checkHotelInput(deps, save.id, save.input);
  const id = await runTransaction(deps.db, async trx => {
    const columns = toHotelColumns(save.input, coordinates);
    const hotelId = save.id ?? (await insertHotel(trx, columns));
    if (save.id) await updateHotel(trx, save.id, columns);
    await replaceAssignments(trx, hotelId, save.input.receptionistIds);
    await replaceHotelPhotos(trx, hotelId, save.input.photos);
    return hotelId;
  });
  return readAdminHotel(deps, id);
}

/** Deletes a hotel unless a booking not yet over holds it (BKG-RES-003: 409). */
export async function deleteHotel(deps: Deps, id: string): Promise<void> {
  await readHotelRow(deps, id);
  await runTransaction(deps.db, async trx => {
    if (await hasBookingsNotOver(trx, { hotelId: id, now: deps.clock.getNow() }))
      throw new Conflict(TEXTS.bookingsNotOver, RuleId.BkgRes003);
    await deleteHotelRow(trx, id, deps.clock.getNow());
  });
}

export async function listAdminRooms(deps: Deps, hotelId: string): Promise<AdminRoom[]> {
  await readHotelRow(deps, hotelId);
  return toAdminRooms(deps, await listRoomRows(deps.db, hotelId));
}

async function readRoomRow(deps: Deps, id: string): Promise<AdminRoomRow> {
  const row = await findRoomRow(deps.db, id);
  if (!row) throw new NotFound(NOT_FOUND_TEXTS.room, RuleId.BkgRes003);
  return row;
}

export async function readAdminRoom(deps: Deps, id: string): Promise<AdminRoom> {
  const [room] = await toAdminRooms(deps, [await readRoomRow(deps, id)]);
  if (!room) throw new NotFound(NOT_FOUND_TEXTS.room, RuleId.BkgRes003);
  return room;
}

const toRoomColumns = (input: RoomInput) => ({
  name: input.name,
  category: input.category,
  rooms: input.rooms,
  capacity: input.capacity,
  size_m2: input.size,
  features: input.features,
  description: input.description.trim(),
  price_per_night: input.pricePerNight,
});

/** Saves a room of a hotel with its photos (DEF-FORM-03). */
async function saveRoom(
  deps: Deps,
  save: { hotelId: string; id: string | null; input: RoomInput }
): Promise<AdminRoom> {
  await checkUploadedPhotos(deps, save.input.photos, 'photos');
  const id = await runTransaction(deps.db, async trx => {
    const columns = toRoomColumns(save.input);
    const roomId = save.id ?? (await insertRoom(trx, { ...columns, hotel_id: save.hotelId }));
    if (save.id) await updateRoom(trx, save.id, columns);
    await replaceRoomPhotos(trx, roomId, save.input.photos);
    return roomId;
  });
  return readAdminRoom(deps, id);
}

export async function createRoom(
  deps: Deps,
  hotelId: string,
  input: RoomInput
): Promise<AdminRoom> {
  await readHotelRow(deps, hotelId);
  return saveRoom(deps, { hotelId, id: null, input });
}

export async function changeRoom(deps: Deps, id: string, input: RoomInput): Promise<AdminRoom> {
  const room = await readRoomRow(deps, id);
  return saveRoom(deps, { hotelId: room.hotel_id, id, input });
}

/** Deletes a room unless a booking not yet over holds it (BKG-RES-003: 409). */
export async function deleteRoom(deps: Deps, id: string): Promise<void> {
  await readRoomRow(deps, id);
  await runTransaction(deps.db, async trx => {
    if (await hasBookingsNotOver(trx, { roomId: id, now: deps.clock.getNow() }))
      throw new Conflict(TEXTS.bookingsNotOver, RuleId.BkgRes003);
    await deleteRoomRow(trx, id, deps.clock.getNow());
  });
}
