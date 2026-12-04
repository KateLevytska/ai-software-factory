// Queries of the front desk on the rooms of the staff's hotels. Never opens a transaction.
import type { Executor } from '../../core/db.ts';

export async function listRooms(
  db: Executor,
  hotelIds: readonly string[]
): Promise<{ id: string; hotelId: string; name: string; category: string; capacity: number }[]> {
  if (hotelIds.length === 0) return [];
  return db
    .selectFrom('rooms')
    .select(['id', 'hotel_id as hotelId', 'name', 'category', 'capacity'])
    .where('hotel_id', 'in', hotelIds)
    .where('deleted_at', 'is', null)
    .orderBy('name')
    .orderBy('id')
    .execute();
}
