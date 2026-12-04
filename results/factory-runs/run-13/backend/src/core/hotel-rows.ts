// The row of a hotel that is not deleted, as every feature that writes under a hotel reads it (BKG-RES-003).
import type { Selectable } from 'kysely';
import type { Executor } from './db.ts';
import type { Database } from './db-schema.ts';
import { NotFound } from './errors.ts';
import { isUuid } from './ids.ts';

/**
 * How long the row is held: not at all, shared (a deletion of the hotel waits for it, saves of rooms
 * run side by side) or exclusive (a save of the hotel waits for it and for the deletion).
 */
export enum RowLock {
  None = 'none',
  Share = 'share',
  Update = 'update',
}

/**
 * Whether the hotel is there and not deleted. Locked, the row is held until the transaction ends, and
 * a deletion that held it first is seen: the answer is `false` once it has committed.
 */
export async function hasLiveHotel(
  db: Executor,
  hotelId: string,
  lock: RowLock = RowLock.None
): Promise<boolean> {
  const row = await db
    .selectFrom('hotels')
    .select('id')
    .where('id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .$if(lock === RowLock.Share, query => query.forShare())
    .$if(lock === RowLock.Update, query => query.forUpdate())
    .executeTakeFirst();
  return row !== undefined;
}

/** The row of the hotel when it is there and not deleted. */
export function findLiveHotel(
  db: Executor,
  hotelId: string
): Promise<Selectable<Database['hotels']> | undefined> {
  return db
    .selectFrom('hotels')
    .selectAll()
    .where('id', '=', hotelId)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();
}

export const NO_SUCH_HOTEL = 'There is no such hotel.';

/** The hotel that is not deleted; an unknown id, a malformed one and a deleted hotel are the same 404. */
export async function readLiveHotel(
  db: Executor,
  hotelId: string
): Promise<Selectable<Database['hotels']>> {
  const hotel = isUuid(hotelId) ? await findLiveHotel(db, hotelId) : undefined;
  if (!hotel) throw new NotFound(NO_SUCH_HOTEL);
  return hotel;
}
