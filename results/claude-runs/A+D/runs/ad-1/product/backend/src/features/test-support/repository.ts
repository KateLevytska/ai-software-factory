// Removal of test data (QA-DATA-07): bookings first, then what they name. Never opens a transaction.
import type { Insertable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import type { UsersTable } from '../../core/db-schema.ts';

export async function insertTestUser(
  db: Executor,
  user: Insertable<UsersTable> & { hotelId?: string }
): Promise<string> {
  const { hotelId, ...columns } = user;
  const row = await db
    .insertInto('users')
    .values(columns)
    .returning('id')
    .executeTakeFirstOrThrow();
  if (hotelId)
    await db
      .insertInto('receptionist_hotels')
      .values({ user_id: row.id, hotel_id: hotelId })
      .execute();
  return row.id;
}

/** Deletes hotels with their rooms and bookings; answers how many hotels went. */
export async function deleteHotels(db: Executor, hotelIds: readonly string[]): Promise<number> {
  if (hotelIds.length === 0) return 0;
  await db.deleteFrom('bookings').where('hotel_id', 'in', hotelIds).execute();
  await db.deleteFrom('reviews').where('hotel_id', 'in', hotelIds).execute();
  await db.deleteFrom('rooms').where('hotel_id', 'in', hotelIds).execute();
  const result = await db.deleteFrom('hotels').where('id', 'in', hotelIds).executeTakeFirst();
  return Number(result.numDeletedRows);
}

/** Deletes users with the bookings they own or made; answers the keys of their files. */
export async function deleteUsers(db: Executor, userIds: readonly string[]): Promise<string[]> {
  if (userIds.length === 0) return [];
  await db
    .deleteFrom('bookings')
    .where(eb => eb.or([eb('owner_id', 'in', userIds), eb('created_by', 'in', userIds)]))
    .execute();
  const files = await db
    .selectFrom('uploads')
    .select('key')
    .where('owner_id', 'in', userIds)
    .execute();
  await db.deleteFrom('users').where('id', 'in', userIds).execute();
  return files.map(file => file.key);
}

/** The ids of test data: hotels named "QA …", users of the test e-mail domain. */
export async function listTestData(
  db: Executor,
  marks: { hotelPrefix: string; emailDomain: string }
): Promise<{ hotelIds: string[]; userIds: string[] }> {
  const [hotels, users] = await Promise.all([
    db.selectFrom('hotels').select('id').where('name', 'like', `${marks.hotelPrefix}%`).execute(),
    db.selectFrom('users').select('id').where('email', 'like', `%@${marks.emailDomain}`).execute(),
  ]);
  return { hotelIds: hotels.map(hotel => hotel.id), userIds: users.map(user => user.id) };
}
