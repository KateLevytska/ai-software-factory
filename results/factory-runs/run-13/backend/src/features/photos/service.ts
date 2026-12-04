// A photo is stored in the file storage and described in the database (data-model.md: `photos`,
// `photo_renditions`). The large rendition is the upload; the small and the medium one are what the
// browser made of it. Which hotel or room takes the photo is the save of that record (BKG-RES-003).
import { randomUUID } from 'node:crypto';
import { PhotoSize } from '../../core/db-schema.ts';
import type { Deps } from '../../core/deps.ts';
import { Conflict, NotFound, RuleViolation } from '../../core/errors.ts';
import { isUuid } from '../../core/ids.ts';
import { createCleanPhoto, detectImageType, type ImageType } from '../../core/photo-bytes.ts';
import type { Photo } from '../../core/photo-schema.ts';
import { RuleId } from '../../core/rule-id.ts';
import { runTransaction } from '../../core/transactions.ts';
import {
  deletePhotoRow,
  deleteRenditionRows,
  insertPhoto,
  listRenditions,
  lockPhoto,
  saveRenditionRow,
} from './repository.ts';

const NO_SUCH_PHOTO = 'There is no such photo.';
const PHOTO_IS_TAKEN =
  'The photo belongs to a hotel or a room already: its renditions are not replaced.';
const LARGE_IS_THE_UPLOAD =
  'The large rendition is the photo that was uploaded; send the small or the medium one.';

/** The key of a rendition in the file storage: one place per photo and size, never a URL. */
const buildFileKey = (photoId: string, size: PhotoSize): string => `photos/${photoId}/${size}`;

/** The path of a rendition on the API (the contract's `Photo`). */
const buildPhotoPath = (photoId: string, size: PhotoSize): string => `/photos/${photoId}/${size}`;

/** Stores the large rendition of a new photo that no hotel or room has yet; its paths are the answer. */
export async function savePhoto(deps: Deps, bytes: Buffer | undefined): Promise<Photo> {
  const photo = createCleanPhoto(bytes);
  const id = randomUUID();
  const key = buildFileKey(id, PhotoSize.Large);
  await deps.files.put(key, photo.bytes, photo.type);
  try {
    await runTransaction(deps.db, async trx => {
      await insertPhoto(trx, { id, contentType: photo.type });
      await saveRenditionRow(trx, {
        photoId: id,
        size: PhotoSize.Large,
        fileKey: key,
        bytes: photo.bytes.length,
      });
    });
  } catch (error) {
    // No row names the file: nothing else would ever remove it.
    await deps.files.remove(key);
    throw error;
  }
  return describePhoto(id);
}

/** The contract's `Photo` of a stored photo: the paths of its three sizes. */
export function describePhoto(photoId: string): Photo {
  return {
    id: photoId,
    small: buildPhotoPath(photoId, PhotoSize.Small),
    medium: buildPhotoPath(photoId, PhotoSize.Medium),
    large: buildPhotoPath(photoId, PhotoSize.Large),
  };
}

/**
 * Removes a photo that nothing refers to any more — the one a user replaced — with its files:
 * its paths are 404 from then on. The rows go in one transaction; the files after its commit, so a
 * failure leaves a file nothing names rather than a row without its file.
 */
export async function deletePhoto(deps: Deps, photoId: string): Promise<void> {
  const keys = await runTransaction(deps.db, async trx => {
    const removed = await deleteRenditionRows(trx, photoId);
    await deletePhotoRow(trx, photoId);
    return removed;
  });
  await Promise.all(keys.map(key => deps.files.remove(key)));
}

/**
 * Stores the small or the medium rendition of a photo no hotel or room has. The photo's row is
 * locked while the file and its row are written: two renditions of one size end as one of them,
 * file and row alike, and a save that gives the photo to a hotel at the same moment waits for it
 * (BKG-RES-003) or is waited for, so a photo that is taken is never replaced.
 */
export async function savePhotoRendition(
  deps: Deps,
  rendition: { photoId: string; size: PhotoSize },
  bytes: Buffer | undefined
): Promise<void> {
  if (rendition.size === PhotoSize.Large)
    throw new RuleViolation(LARGE_IS_THE_UPLOAD, undefined, [
      { field: 'size', message: LARGE_IS_THE_UPLOAD },
    ]);
  const photo = createCleanPhoto(bytes);
  if (!isUuid(rendition.photoId)) throw new NotFound(NO_SUCH_PHOTO);
  const key = buildFileKey(rendition.photoId, rendition.size);
  await runTransaction(deps.db, async trx => {
    const row = await lockPhoto(trx, rendition.photoId);
    if (!row) throw new NotFound(NO_SUCH_PHOTO);
    if (row.hotel_id || row.room_id) throw new Conflict(PHOTO_IS_TAKEN, RuleId.BkgRes003);
    await deps.files.put(key, photo.bytes, photo.type);
    await saveRenditionRow(trx, {
      photoId: rendition.photoId,
      size: rendition.size,
      fileKey: key,
      bytes: photo.bytes.length,
    });
  });
}

/** What the picture is made of, for a reply. */
export interface PhotoFile {
  readonly bytes: Buffer;
  readonly type: ImageType;
}

/** The rendition of the size, or the large one when it was not uploaded; no such photo is a 404. */
export async function readPhoto(deps: Deps, photoId: string, size: PhotoSize): Promise<PhotoFile> {
  if (!isUuid(photoId)) throw new NotFound(NO_SUCH_PHOTO);
  const renditions = await listRenditions(deps.db, photoId, [size, PhotoSize.Large]);
  const chosen = renditions.find(row => row.size === size) ?? renditions[0];
  const bytes = chosen && (await deps.files.get(chosen.file_key));
  const type = bytes ? detectImageType(bytes) : undefined;
  if (!bytes || !type) throw new NotFound(NO_SUCH_PHOTO);
  return { bytes, type };
}
