// The writes of a receptionist's hotels (BKG-STAFF-001) that a hotel's save and an invitation share.
import type { Executor } from './db.ts';

/** A receptionist serving a hotel. */
interface HotelAssignment {
  readonly hotel_id: string;
  readonly user_id: string;
}

/** Stores the assignments; one the hotel already has stays as it is (the pair is the key). */
export async function insertHotelAssignmentRows(
  db: Executor,
  rows: readonly HotelAssignment[]
): Promise<void> {
  if (!rows.length) return;
  await db
    .insertInto('hotel_receptionists')
    .values([...rows])
    .onConflict(conflict => conflict.columns(['hotel_id', 'user_id']).doNothing())
    .execute();
}

const joinLiveAssignments = (db: Executor, userIds: readonly string[]) =>
  db
    .selectFrom('hotel_receptionists')
    .innerJoin('hotels', 'hotels.id', 'hotel_receptionists.hotel_id')
    .where('hotel_receptionists.user_id', 'in', [...userIds])
    .where('hotels.deleted_at', 'is', null);

/** The assignments of these receptionists to hotels not deleted, joined with the hotel: a list adds what it selects and its order. */
export const selectLiveAssignments = (
  db: Executor,
  userIds: readonly string[]
): ReturnType<typeof joinLiveAssignments> => joinLiveAssignments(db, userIds);
