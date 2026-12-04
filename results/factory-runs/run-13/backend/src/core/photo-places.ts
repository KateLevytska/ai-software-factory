// The photos of a hotel or a room (BKG-RES-003): a save names them by id, in order. The photos' rows are
// locked in id order, so saves that name the same photo run one after the other and the claim of a photo
// is read under the lock; the photos the save leaves out are deleted with their renditions.
import { sql } from 'kysely';
import type { Executor } from './db.ts';
import { buildFieldViolation } from './errors.ts';
import { isUuid } from './ids.ts';
import { RuleId } from './rule-id.ts';

/** What owns a photo, by the column of `photos` that names it (a photo of neither is free, or a person's own). */
export enum PhotoOwnerKind {
  Hotel = 'hotel_id',
  Room = 'room_id',
}

export interface PhotoOwner {
  readonly kind: PhotoOwnerKind;
  readonly id: string;
}

/** The kind of owner a photo of this kind must not have as well: a photo has one owner (`ck_photos_owner`). */
const OTHER_KIND: Record<PhotoOwnerKind, PhotoOwnerKind> = {
  [PhotoOwnerKind.Hotel]: PhotoOwnerKind.Room,
  [PhotoOwnerKind.Room]: PhotoOwnerKind.Hotel,
};

const NOT_PHOTOS: Record<PhotoOwnerKind, string> = {
  [PhotoOwnerKind.Hotel]: 'Every photo must be one just uploaded or one of this hotel.',
  [PhotoOwnerKind.Room]: 'Every photo must be one just uploaded or one of this room.',
};

interface LockedPhoto {
  readonly id: string;
  readonly hotel_id: string | null;
  readonly room_id: string | null;
  /** The photo is somebody's own (`users.photo_id`), not one the admin uploaded for a hotel or a room. */
  readonly is_profile_photo: boolean;
}

/** The photos' rows, locked in id order: a save that claims a photo waits for the one that claimed it first. */
function lockPhotos(db: Executor, photoIds: readonly string[]): Promise<LockedPhoto[]> {
  if (!photoIds.length) return Promise.resolve([]);
  return db
    .selectFrom('photos')
    .select([
      'photos.id',
      'photos.hotel_id',
      'photos.room_id',
      sql<boolean>`EXISTS (SELECT 1 FROM users WHERE users.photo_id = photos.id)`.as(
        'is_profile_photo'
      ),
    ])
    .where('photos.id', 'in', [...photoIds])
    .orderBy('photos.id')
    .forUpdate()
    .execute();
}

/** Who has the photo, by kind of owner. */
const readOwners = (photo: LockedPhoto): Record<PhotoOwnerKind, string | null> => ({
  [PhotoOwnerKind.Hotel]: photo.hotel_id,
  [PhotoOwnerKind.Room]: photo.room_id,
});

/** A photo that is free (just uploaded) or already the owner's; never another's or a person's own. */
function isAvailableTo(photo: LockedPhoto, owner: PhotoOwner): boolean {
  if (photo.is_profile_photo) return false;
  const owners = readOwners(photo);
  return owners[OTHER_KIND[owner.kind]] === null && [null, owner.id].includes(owners[owner.kind]);
}

/** The photos of the owner, as a condition of a query on `photos`. */
const buildOwnedByFilter = (owner: PhotoOwner) =>
  sql<boolean>`photos.${sql.ref(owner.kind)} = ${owner.id}`;

/** The files of the owner's photos that its save leaves out. */
async function listDroppedFileKeys(
  db: Executor,
  owner: PhotoOwner,
  keptPhotoIds: readonly string[]
): Promise<string[]> {
  const rows = await db
    .selectFrom('photos')
    .innerJoin('photo_renditions', 'photo_renditions.photo_id', 'photos.id')
    .select('photo_renditions.file_key')
    .where(buildOwnedByFilter(owner))
    .$if(keptPhotoIds.length > 0, query => query.where('photos.id', 'not in', [...keptPhotoIds]))
    .execute();
  return rows.map(row => row.file_key);
}

/** The owner's photos that its save leaves out are gone, with their renditions (cascade). */
async function deleteDroppedPhotos(
  db: Executor,
  owner: PhotoOwner,
  keptPhotoIds: readonly string[]
): Promise<void> {
  await db
    .deleteFrom('photos')
    .where(buildOwnedByFilter(owner))
    .$if(keptPhotoIds.length > 0, query => query.where('photos.id', 'not in', [...keptPhotoIds]))
    .execute();
}

/** The photos belong to the owner in the order given: the first is the cover. */
async function updatePhotoPlaces(
  db: Executor,
  owner: PhotoOwner,
  photoIds: readonly string[]
): Promise<void> {
  if (!photoIds.length) return;
  await sql`
    UPDATE photos SET ${sql.ref(owner.kind)} = ${owner.id}, position = placed.rank - 1
    FROM unnest(${[...photoIds]}::uuid[]) WITH ORDINALITY AS placed(id, rank)
    WHERE photos.id = placed.id
  `.execute(db);
}

/**
 * The owner's photos are exactly those of the save, in their order; one that is not free or the owner's
 * is a 422 at `photoIds`. A photo it drops is deleted with its renditions; the keys of their files are
 * answered, to be removed once the save has committed.
 */
export async function savePhotosOf(
  db: Executor,
  owner: PhotoOwner,
  photoIds: readonly string[]
): Promise<string[]> {
  const photos = photoIds.every(isUuid) ? await lockPhotos(db, photoIds) : [];
  if (photos.length !== photoIds.length || !photos.every(photo => isAvailableTo(photo, owner)))
    throw buildFieldViolation('photoIds', NOT_PHOTOS[owner.kind], RuleId.BkgRes003);
  const droppedKeys = await listDroppedFileKeys(db, owner, photoIds);
  await deleteDroppedPhotos(db, owner, photoIds);
  await updatePhotoPlaces(db, owner, photoIds);
  return droppedKeys;
}

/** The ids of the hotel's photos in their order: the first is the cover. */
export async function listPhotoIdsOfHotel(db: Executor, hotelId: string): Promise<string[]> {
  const rows = await db
    .selectFrom('photos')
    .select('id')
    .where('hotel_id', '=', hotelId)
    .orderBy('position')
    .orderBy('id')
    .execute();
  return rows.map(row => row.id);
}

/** The cover of each of the hotels that has a photo: its first one, by hotel. */
export async function listCoverPhotoIds(
  db: Executor,
  hotelIds: readonly string[]
): Promise<{ hotel_id: string | null; id: string }[]> {
  if (!hotelIds.length) return [];
  return db
    .selectFrom('photos')
    .select(['hotel_id', 'id'])
    .distinctOn('hotel_id')
    .where('hotel_id', 'in', [...hotelIds])
    .orderBy('hotel_id')
    .orderBy('position')
    .orderBy('id')
    .execute();
}

/** The photos of the rooms, each with its room, in their order. */
export async function listPhotoIdsOfRooms(
  db: Executor,
  roomIds: readonly string[]
): Promise<{ room_id: string | null; id: string }[]> {
  if (!roomIds.length) return [];
  return db
    .selectFrom('photos')
    .select(['room_id', 'id'])
    .where('room_id', 'in', [...roomIds])
    .orderBy('position')
    .orderBy('id')
    .execute();
}

/** The cover photo id of each of the hotels that has one, by hotel id; a hotel named twice is read once. */
export async function mapCoverPhotoIds(
  db: Executor,
  hotelIds: readonly string[]
): Promise<Map<string, string>> {
  const covers = await listCoverPhotoIds(db, [...new Set(hotelIds)]);
  return new Map(covers.flatMap(cover => (cover.hotel_id ? [[cover.hotel_id, cover.id]] : [])));
}
