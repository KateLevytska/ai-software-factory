// A photo nobody took (UC-19): uploaded, but no save gave it to a hotel or a room and no profile
// uses it within a day is removed with its renditions and their files.
import type { Deps } from './deps.ts';
import { runTransaction } from './transactions.ts';

const HOURS_A_DAY = 24;
const MS_PER_HOUR = 3_600_000;
const SWEEP_BATCH = 50;

/** Deletes the untaken photos older than a day; answers how many. A photo a save holds locked is taken, so it is skipped. */
export async function removeUntakenPhotos(deps: Deps): Promise<number> {
  const cutoff = new Date(deps.clock.realNow().getTime() - HOURS_A_DAY * MS_PER_HOUR);
  const removed = await runTransaction(deps.db, async trx => {
    const photos = await trx
      .selectFrom('photos')
      .select('id')
      .where('hotel_id', 'is', null)
      .where('room_id', 'is', null)
      .where('created_at', '<', cutoff)
      .where(builder =>
        builder.not(
          builder.exists(
            builder
              .selectFrom('users')
              .select('users.id')
              .whereRef('users.photo_id', '=', 'photos.id')
          )
        )
      )
      .orderBy('id')
      .limit(SWEEP_BATCH)
      .forUpdate()
      .skipLocked()
      .execute();
    if (!photos.length) return { count: 0, keys: [] };
    const ids = photos.map(photo => photo.id);
    const renditions = await trx
      .deleteFrom('photo_renditions')
      .where('photo_id', 'in', ids)
      .returning('file_key')
      .execute();
    await trx.deleteFrom('photos').where('id', 'in', ids).execute();
    return { count: ids.length, keys: renditions.map(rendition => rendition.file_key) };
  });
  // The files go after the commit: a rolled-back sweep must not leave rows without files.
  for (const key of removed.keys) await deps.files.remove(key);
  return removed.count;
}
