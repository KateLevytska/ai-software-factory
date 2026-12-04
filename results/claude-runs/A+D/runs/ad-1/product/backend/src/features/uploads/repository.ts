// Queries on uploaded files. Never opens a transaction.
import type { Executor } from '../../core/db.ts';

export async function insertUpload(
  db: Executor,
  upload: { key: string; ownerId: string; contentType: string; sizeBytes: number }
): Promise<void> {
  await db
    .insertInto('uploads')
    .values({
      key: upload.key,
      owner_id: upload.ownerId,
      content_type: upload.contentType,
      size_bytes: upload.sizeBytes,
    })
    .execute();
}

export async function findUploadType(db: Executor, key: string): Promise<string | undefined> {
  const row = await db
    .selectFrom('uploads')
    .select('content_type')
    .where('key', '=', key)
    .executeTakeFirst();
  return row?.content_type;
}

/** How many of the keys are uploaded files. */
export async function countUploads(db: Executor, keys: readonly string[]): Promise<number> {
  if (keys.length === 0) return 0;
  const row = await db
    .selectFrom('uploads')
    .select(eb => eb.fn.countAll<string>().as('count'))
    .where('key', 'in', keys)
    .executeTakeFirstOrThrow();
  return Number(row.count);
}
