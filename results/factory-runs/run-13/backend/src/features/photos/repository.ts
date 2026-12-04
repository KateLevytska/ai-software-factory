import type { Executor } from '../../core/db.ts';
import type { PhotoSize } from '../../core/db-schema.ts';

/** A photo with no hotel and no room yet; its large rendition is added in the same transaction. */
export async function insertPhoto(
  db: Executor,
  photo: { id: string; contentType: string }
): Promise<void> {
  await db.insertInto('photos').values({ id: photo.id, content_type: photo.contentType }).execute();
}

interface LockedPhoto {
  readonly id: string;
  readonly hotel_id: string | null;
  readonly room_id: string | null;
}

/** The photo's row, locked until the transaction ends: whoever gives the photo to a hotel or a room waits for it, and it for them. */
export function lockPhoto(db: Executor, photoId: string): Promise<LockedPhoto | undefined> {
  return db
    .selectFrom('photos')
    .select(['id', 'hotel_id', 'room_id'])
    .where('id', '=', photoId)
    .forUpdate()
    .executeTakeFirst();
}

interface RenditionRow {
  readonly photoId: string;
  readonly size: PhotoSize;
  readonly fileKey: string;
  readonly bytes: number;
}

/** Stores the rendition of a size, replacing the one that is there. */
export async function saveRenditionRow(db: Executor, rendition: RenditionRow): Promise<void> {
  await db
    .insertInto('photo_renditions')
    .values({
      photo_id: rendition.photoId,
      size: rendition.size,
      file_key: rendition.fileKey,
      bytes: rendition.bytes,
    })
    .onConflict(conflict =>
      conflict
        .columns(['photo_id', 'size'])
        .doUpdateSet({ file_key: rendition.fileKey, bytes: rendition.bytes })
    )
    .execute();
}

/** Deletes every rendition of the photo and answers the keys of their files. */
export async function deleteRenditionRows(db: Executor, photoId: string): Promise<string[]> {
  const rows = await db
    .deleteFrom('photo_renditions')
    .where('photo_id', '=', photoId)
    .returning('file_key')
    .execute();
  return rows.map(row => row.file_key);
}

export async function deletePhotoRow(db: Executor, photoId: string): Promise<void> {
  await db.deleteFrom('photos').where('id', '=', photoId).execute();
}

/** The photo's renditions of these sizes, with the key of each file. */
export function listRenditions(
  db: Executor,
  photoId: string,
  sizes: readonly PhotoSize[]
): Promise<{ size: PhotoSize; file_key: string }[]> {
  return db
    .selectFrom('photo_renditions')
    .select(['size', 'file_key'])
    .where('photo_id', '=', photoId)
    .where('size', 'in', [...sizes])
    .execute();
}
