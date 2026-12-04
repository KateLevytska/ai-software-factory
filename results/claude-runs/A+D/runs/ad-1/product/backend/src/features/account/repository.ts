// Queries on accounts, their sessions, codes and the sign-in lockout. Never opens a transaction.
import { sql, type Insertable, type Selectable, type Updateable } from 'kysely';
import type { Executor } from '../../core/db.ts';
import type { UsersTable } from '../../core/db-schema.ts';
import { Role, UserStatus } from '../../core/security.ts';

export type UserRow = Selectable<UsersTable>;

export async function findUserByEmail(db: Executor, email: string): Promise<UserRow | undefined> {
  return db.selectFrom('users').selectAll().where('email', '=', email).executeTakeFirst();
}

export async function findUserById(db: Executor, id: string): Promise<UserRow | undefined> {
  return db.selectFrom('users').selectAll().where('id', '=', id).executeTakeFirst();
}

export async function insertUser(db: Executor, user: Insertable<UsersTable>): Promise<UserRow> {
  return db.insertInto('users').values(user).returningAll().executeTakeFirstOrThrow();
}

export async function updateUser(
  db: Executor,
  id: string,
  changes: Updateable<UsersTable>
): Promise<UserRow> {
  return db
    .updateTable('users')
    .set(changes)
    .where('id', '=', id)
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** The hotels a receptionist works at, by name. */
export async function listUserHotels(
  db: Executor,
  userId: string
): Promise<{ id: string; name: string }[]> {
  return db
    .selectFrom('receptionist_hotels')
    .innerJoin('hotels', 'hotels.id', 'receptionist_hotels.hotel_id')
    .select(['hotels.id', 'hotels.name'])
    .where('receptionist_hotels.user_id', '=', userId)
    .where('hotels.deleted_at', 'is', null)
    .orderBy('hotels.name')
    .execute();
}

export async function insertSession(
  db: Executor,
  session: { userId: string; refreshHash: string; expiresAt: Date }
): Promise<string> {
  const row = await db
    .insertInto('sessions')
    .values({
      user_id: session.userId,
      refresh_hash: session.refreshHash,
      expires_at: session.expiresAt,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/** Takes an open session by its refresh token and closes it (a refresh token is used once). */
export async function takeSession(
  db: Executor,
  refreshHash: string,
  now: Date
): Promise<{ id: string; userId: string } | undefined> {
  const row = await db
    .updateTable('sessions')
    .set({ revoked_at: now })
    .where('refresh_hash', '=', refreshHash)
    .where('revoked_at', 'is', null)
    .where('expires_at', '>', now)
    .returning(['id', 'user_id'])
    .executeTakeFirst();
  return row && { id: row.id, userId: row.user_id };
}

export async function closeSession(db: Executor, sessionId: string, now: Date): Promise<void> {
  await db
    .updateTable('sessions')
    .set({ revoked_at: now })
    .where('id', '=', sessionId)
    .where('revoked_at', 'is', null)
    .execute();
}

/** Ends every session of the accounts (blocked or archived ones, BKG-STAFF-001). */
export async function closeUserSessions(
  db: Executor,
  userIds: readonly string[],
  now: Date
): Promise<void> {
  if (userIds.length === 0) return;
  await db
    .updateTable('sessions')
    .set({ revoked_at: now })
    .where('user_id', 'in', userIds)
    .where('revoked_at', 'is', null)
    .execute();
}

/** A new code replaces the previous one of the same purpose (D-15). */
export async function saveCode(
  db: Executor,
  code: {
    userId: string;
    purpose: string;
    codeHash: string;
    newEmail: string | null;
    expiresAt: Date;
  }
): Promise<void> {
  const values = {
    user_id: code.userId,
    purpose: code.purpose,
    code_hash: code.codeHash,
    new_email: code.newEmail,
    expires_at: code.expiresAt,
  };
  await db
    .insertInto('codes')
    .values(values)
    .onConflict(conflict =>
      conflict.columns(['user_id', 'purpose']).doUpdateSet({
        code_hash: values.code_hash,
        new_email: values.new_email,
        expires_at: values.expires_at,
      })
    )
    .execute();
}

/** Uses a valid code once: it is deleted when it matches; answers its new e-mail (or null). */
export async function takeCode(
  db: Executor,
  code: { userId: string; purpose: string; codeHash: string; now: Date }
): Promise<{ newEmail: string | null } | undefined> {
  const row = await db
    .deleteFrom('codes')
    .where('user_id', '=', code.userId)
    .where('purpose', '=', code.purpose)
    .where('code_hash', '=', code.codeHash)
    .where('expires_at', '>', code.now)
    .returning('new_email')
    .executeTakeFirst();
  return row && { newEmail: row.new_email };
}

/** Whether sign-in from the address is locked now (DEF-SEC-01). */
export async function isSignInLocked(db: Executor, ip: string, now: Date): Promise<boolean> {
  const row = await db
    .selectFrom('sign_in_failures')
    .select('locked_until')
    .where('ip', '=', ip)
    .executeTakeFirst();
  return Boolean(row?.locked_until && row.locked_until > now);
}

/**
 * Counts a failed sign-in of the address in one statement: inside the window it adds one, after it
 * the window starts again; reaching the limit locks the address for the window's length (DEF-SEC-01).
 * Answers the failures of the current window.
 */
export async function countSignInFailure(
  db: Executor,
  failure: { ip: string; now: Date; windowStart: Date; limit: number; lockedUntil: Date }
): Promise<number> {
  const { ip, now, windowStart, limit, lockedUntil } = failure;
  const inWindow = sql<boolean>`sign_in_failures.window_started_at > ${windowStart}`;
  const failures = sql<number>`CASE WHEN ${inWindow} THEN sign_in_failures.failures + 1 ELSE 1 END`;
  const row = await db
    .insertInto('sign_in_failures')
    .values({
      ip,
      failures: 1,
      window_started_at: now,
      locked_until: limit <= 1 ? lockedUntil : null,
    })
    .onConflict(conflict =>
      conflict.column('ip').doUpdateSet({
        failures,
        window_started_at: sql`CASE WHEN ${inWindow} THEN sign_in_failures.window_started_at ELSE ${now} END`,
        locked_until: sql`CASE WHEN ${failures} >= ${limit} THEN ${lockedUntil}::timestamptz ELSE sign_in_failures.locked_until END`,
      })
    )
    .returning('failures')
    .executeTakeFirstOrThrow();
  return row.failures;
}

/** Forgets every count and lock (test support, DEF-SEC-01). */
export async function deleteSignInFailures(db: Executor): Promise<void> {
  await db.deleteFrom('sign_in_failures').execute();
}

/** The active customer with this e-mail (a booking the front desk makes for them, BKG-DESK-001). */
export async function findActiveCustomer(
  db: Executor,
  email: string
): Promise<UserRow | undefined> {
  return db
    .selectFrom('users')
    .selectAll()
    .where('email', '=', email)
    .where('role', '=', Role.Customer)
    .where('status', '=', UserStatus.Active)
    .executeTakeFirst();
}

export async function addHotelAssignment(
  db: Executor,
  userId: string,
  hotelId: string
): Promise<void> {
  await db
    .insertInto('receptionist_hotels')
    .values({ user_id: userId, hotel_id: hotelId })
    .execute();
}
