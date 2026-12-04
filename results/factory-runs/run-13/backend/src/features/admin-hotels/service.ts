// The admin's hotels (UC-19, BKG-RES-003): a hotel is saved with its photos and receptionists in one
// transaction. The hotel's row is locked first, then the receptionists' rows and the photos' rows,
// each in id order: saves that name the same receptionist or photo run one after the other, and the
// count of a receptionist's hotels (BKG-STAFF-001) and the claim of a photo are read under the lock.
import { padClockTime } from '../../core/clock-time.ts';
import type { Executor } from '../../core/db.ts';
import { UserStatus } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import {
  buildFieldViolation,
  NotFound,
  RuleViolation,
  type FieldProblem,
} from '../../core/errors.ts';
import { hasLiveHotel, NO_SUCH_HOTEL, readLiveHotel, RowLock } from '../../core/hotel-rows.ts';
import { describeHotel } from '../../core/hotel-schema.ts';
import { isUuid } from '../../core/ids.ts';
import { locateMapLink } from '../../core/map-links.ts';
import { checkNoOpenBooking } from '../../core/open-bookings.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import { PhotoOwnerKind, listPhotoIdsOfHotel, savePhotosOf } from '../../core/photo-places.ts';
import { RuleId } from '../../core/rule-id.ts';
import { Role } from '../../core/security.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../core/staff-limits.ts';
import { runTransaction } from '../../core/transactions.ts';
import { describePhoto } from '../photos/service.ts';
import {
  countActiveReceptionists,
  countHotels,
  countOtherServedHotels,
  deleteAssignmentsExcept,
  deleteAssignmentsToDeletedHotels,
  insertAssignments,
  insertHotel,
  listAssignedUserIds,
  listActiveReceptionistRows,
  listHotelRows,
  listReceptionistRowsOfHotel,
  listServedHotels,
  lockRoomIdsOfHotel,
  lockUsers,
  markHotelDeleted,
  updateHotel,
  type HotelFields,
  type HotelListRow,
  type LockedReceptionist,
  type ReceptionistRow,
} from './repository.ts';
import type {
  AdminHotel,
  AdminHotelRow,
  HotelListQuery,
  HotelSave,
  Receptionist,
  ReceptionistListQuery,
} from './schemas.ts';

const INVALID_HOTEL = 'The hotel is not saved: some of its fields are not valid.';
const UNKNOWN_ZONE = 'The time zone is not one the server accepts: choose it from the list.';
const UNREADABLE_LINK =
  'Paste the Google Maps link of the place (from its Share button): a link of another site, or one without a place, cannot be read.';
const HOTEL_HAS_OPEN_BOOKINGS =
  'The hotel has bookings that are not over yet: it can be deleted when they are.';
const NOT_RECEPTIONISTS = 'Every receptionist must be an active receptionist.';
const TOO_MANY_HOTELS = `A receptionist serves at most ${MAX_HOTELS_PER_RECEPTIONIST} hotel(s): this one already serves the most.`;
/** A receptionist invited and not yet named has no name to show. */
const NO_NAME = '';
/** The zones the client chooses from (DEF-FORM-01): the server accepts the same list. */
const TIME_ZONES: ReadonlySet<string> = new Set(Intl.supportedValuesOf('timeZone'));

/** The canonical form of a zone's name: `Area/City` (more parts allowed), each part capitalised. */
const CANONICAL_ZONE_NAME = /^[A-Z][A-Za-z0-9_+-]*(?:\/[A-Z][A-Za-z0-9_+-]*)+$/;

const findRegion = (zone: string): string => zone.slice(0, zone.indexOf('/'));

/**
 * Whether the name is a zone the client chooses from: one of the server's list, or a name the
 * browser's list has where this runtime's list has another spelling of the same zone (`Europe/Kyiv`
 * where this runtime lists `Europe/Kiev`: the two lists differ by the version of their time zone
 * data). Such a name is in the canonical `Area/City` form, in the same region with the same case as
 * the listed zone it resolves to; `US/Eastern`, `Japan` and `europe/kyiv` are no zone of any list.
 * The zone is kept as it was chosen.
 */
function isAcceptedTimeZone(name: string): boolean {
  if (TIME_ZONES.has(name)) return true;
  if (!CANONICAL_ZONE_NAME.test(name)) return false;
  try {
    const zone = new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone;
    return (
      TIME_ZONES.has(zone) &&
      findRegion(zone) === findRegion(name) &&
      zone.toLowerCase() !== name.toLowerCase()
    );
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

/**
 * The values of the hotel's own row, or a 422 naming every field that is wrong: the time zone from
 * the server's list and the coordinates read from the link (a short link is followed first, outside
 * any transaction: it waits for the network).
 */
async function buildHotelFields(deps: Deps, input: HotelSave): Promise<HotelFields> {
  const mapLink = input.mapLink.trim();
  const point = await locateMapLink(deps.mapLinks, mapLink);
  const isZoneKnown = isAcceptedTimeZone(input.timeZone);
  const problems: FieldProblem[] = [];
  if (!isZoneKnown) problems.push({ field: 'timeZone', message: UNKNOWN_ZONE });
  if (!point) problems.push({ field: 'mapLink', message: UNREADABLE_LINK });
  if (!point || !isZoneKnown) throw new RuleViolation(INVALID_HOTEL, RuleId.BkgRes003, problems);
  return {
    name: input.name.trim(),
    city: input.city.trim(),
    country: input.country.trim(),
    stars: input.stars,
    description: input.description.trim(),
    amenities: input.amenities,
    timeZone: input.timeZone,
    checkInTime: padClockTime(input.checkInTime),
    mapLink,
    latitude: point.latitude,
    longitude: point.longitude,
  };
}

const isActiveReceptionist = (user: LockedReceptionist): boolean =>
  user.role === Role.Receptionist && user.status === UserStatus.Active;

/**
 * Active receptionists, each within the number of hotels one may serve. The assignments to deleted
 * hotels of those this save newly assigns end with it; one the hotel has already keeps them (data-model.md).
 */
async function checkReceptionists(
  db: Executor,
  hotelId: string,
  receptionistIds: string[]
): Promise<void> {
  const users = receptionistIds.every(isUuid) ? await lockUsers(db, receptionistIds) : [];
  if (users.length !== receptionistIds.length || !users.every(isActiveReceptionist))
    throw buildFieldViolation('receptionistIds', NOT_RECEPTIONISTS, RuleId.BkgStaff001);
  const served = await countOtherServedHotels(db, receptionistIds, hotelId);
  if (served.some(row => row.hotels >= MAX_HOTELS_PER_RECEPTIONIST))
    throw buildFieldViolation('receptionistIds', TOO_MANY_HOTELS, RuleId.BkgStaff001);
  const already = new Set(await listAssignedUserIds(db, hotelId, receptionistIds));
  const newcomers = receptionistIds.filter(userId => !already.has(userId));
  if (newcomers.length) await deleteAssignmentsToDeletedHotels(db, newcomers);
}

/** The hotel's receptionists are exactly those of the save (none is allowed, BKG-STAFF-001). */
async function saveReceptionists(
  db: Executor,
  hotelId: string,
  receptionistIds: string[]
): Promise<void> {
  if (receptionistIds.length) await checkReceptionists(db, hotelId, receptionistIds);
  await deleteAssignmentsExcept(db, hotelId, receptionistIds);
  await insertAssignments(db, hotelId, receptionistIds);
}

async function buildReceptionists(db: Executor, rows: ReceptionistRow[]): Promise<Receptionist[]> {
  const served = await listServedHotels(
    db,
    rows.map(row => row.id)
  );
  return rows.map(row => ({
    id: row.id,
    firstName: row.first_name ?? NO_NAME,
    lastName: row.last_name ?? NO_NAME,
    email: row.email,
    hotelIds: served.filter(pair => pair.user_id === row.id).map(pair => pair.hotel_id),
  }));
}

/** The hotel as its form shows it; a deleted or unknown one is a 404. */
async function readHotel(db: Executor, hotelId: string): Promise<AdminHotel> {
  const hotel = await readLiveHotel(db, hotelId);
  const [receptionistRows, photoIds] = await Promise.all([
    listReceptionistRowsOfHotel(db, hotelId),
    listPhotoIdsOfHotel(db, hotelId),
  ]);
  return {
    ...describeHotel(hotel),
    receptionists: await buildReceptionists(db, receptionistRows),
    photos: photoIds.map(describePhoto),
  };
}

/** Inserts the hotel, or updates the one with the id under its lock; a hotel that is not there is a 404. */
async function writeHotel(
  db: Executor,
  hotelId: string | undefined,
  fields: HotelFields
): Promise<string> {
  if (hotelId === undefined) return insertHotel(db, fields);
  // Exclusive: a save waits for another save and for a deletion of the hotel (BKG-RES-003).
  if (!isUuid(hotelId) || !(await hasLiveHotel(db, hotelId, RowLock.Update)))
    throw new NotFound(NO_SUCH_HOTEL);
  await updateHotel(db, hotelId, fields);
  return hotelId;
}

/** One save: the fields, the receptionists and the photos in one transaction, all or none (BKG-RES-003). */
async function saveHotel(
  deps: Deps,
  hotelId: string | undefined,
  input: HotelSave
): Promise<AdminHotel> {
  const fields = await buildHotelFields(deps, input);
  const saved = await runTransaction(deps.db, async trx => {
    const id = await writeHotel(trx, hotelId, fields);
    await saveReceptionists(trx, id, input.receptionistIds);
    const droppedKeys = await savePhotosOf(trx, { kind: PhotoOwnerKind.Hotel, id }, input.photoIds);
    return { hotel: await readHotel(trx, id), droppedKeys };
  });
  await Promise.all(saved.droppedKeys.map(key => deps.files.remove(key)));
  return saved.hotel;
}

export const addHotel = (deps: Deps, input: HotelSave): Promise<AdminHotel> =>
  saveHotel(deps, undefined, input);

export const changeHotel = (deps: Deps, hotelId: string, input: HotelSave): Promise<AdminHotel> =>
  saveHotel(deps, hotelId, input);

export const getHotel = (deps: Deps, hotelId: string): Promise<AdminHotel> =>
  readHotel(deps.db, hotelId);

/**
 * Deletes the hotel and its rooms (BKG-RES-003). The hotel's row and then its rooms' rows are taken
 * `FOR UPDATE`: a save of the hotel, a new room and a booking wait for the deletion and then find the
 * hotel gone, and a booking made first is seen by the look for open ones.
 */
export async function removeHotel(deps: Deps, hotelId: string): Promise<void> {
  await runTransaction(deps.db, async trx => {
    if (!isUuid(hotelId) || !(await hasLiveHotel(trx, hotelId, RowLock.Update)))
      throw new NotFound(NO_SUCH_HOTEL);
    const now = deps.clock.now();
    await checkNoOpenBooking(trx, {
      ids: await lockRoomIdsOfHotel(trx, hotelId),
      now,
      message: HOTEL_HAS_OPEN_BOOKINGS,
    });
    await markHotelDeleted(trx, hotelId, now);
  });
}

function toHotelRow(row: HotelListRow): AdminHotelRow {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    country: row.country,
    stars: row.stars,
    roomsCount: row.rooms_count,
    ...(row.cover_photo_id ? { photo: describePhoto(row.cover_photo_id) } : {}),
  };
}

/** A page of the hotels that are not deleted, by name, then by id; `query` matches a part of the name or the city. */
export function listHotels(deps: Deps, query: HotelListQuery): Promise<Page<AdminHotelRow>> {
  const search = query.query?.trim();
  return loadPage(readPageRequest(query), {
    list: async window => (await listHotelRows(deps.db, search, window)).map(toHotelRow),
    count: () => countHotels(deps.db, search),
  });
}

/** A page of the ACTIVE receptionists to choose from, by name, then by id; `query` matches a part of the name or the e-mail. */
export function listActiveReceptionists(
  deps: Deps,
  query: ReceptionistListQuery
): Promise<Page<Receptionist>> {
  const search = query.query?.trim();
  return loadPage(readPageRequest(query), {
    list: async window =>
      buildReceptionists(deps.db, await listActiveReceptionistRows(deps.db, search, window)),
    count: () => countActiveReceptionists(deps.db, search),
  });
}
