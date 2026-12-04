import { sql } from 'kysely';
import type { EmailCodePurpose } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { Role } from '../../core/security.ts';

/** What the profile shows of an account; the names of an invited account are not set yet. */
export interface ProfileRow {
  readonly id: string;
  readonly role: Role;
  readonly first_name: string | null;
  readonly last_name: string | null;
  readonly email: string;
  readonly email_confirmed_at: Date | null;
  readonly phone: string | null;
  readonly photo_id: string | null;
}

const PROFILE_COLUMNS = [
  'id',
  'role',
  'first_name',
  'last_name',
  'email',
  'email_confirmed_at',
  'phone',
  'photo_id',
] as const;

/** The account's own row: the caller passes the principal's id, never an id from the request (BE-SEC-02). */
export function findProfileRow(db: Executor, userId: string): Promise<ProfileRow | undefined> {
  return db.selectFrom('users').select(PROFILE_COLUMNS).where('id', '=', userId).executeTakeFirst();
}

/** The names and the phone saved together, in one statement; the row as it is stored. */
export function updateProfileRow(
  db: Executor,
  userId: string,
  values: { firstName: string; lastName: string; phone: string | null }
): Promise<ProfileRow | undefined> {
  return db
    .updateTable('users')
    .set({ first_name: values.firstName, last_name: values.lastName, phone: values.phone })
    .where('id', '=', userId)
    .returning(PROFILE_COLUMNS)
    .executeTakeFirst();
}

/** What a change of the account's photo or password reads under the lock. */
export interface LockedUser {
  readonly photo_id: string | null;
  readonly password_hash: string | null;
}

/**
 * The account's photo and password hash, the row locked until the transaction ends: two
 * replacements of the photo at once take turns, each removing the photo it found and replaced, and
 * a password change that waits for another compares with the hash the other stored.
 */
export function lockUserRow(db: Executor, userId: string): Promise<LockedUser | undefined> {
  return db
    .selectFrom('users')
    .select(['photo_id', 'password_hash'])
    .where('id', '=', userId)
    .forUpdate()
    .executeTakeFirst();
}

/** Whether an account has the e-mail, whatever its letter case (one account per e-mail: `uq_users_email`). */
export async function isEmailTaken(db: Executor, email: string): Promise<boolean> {
  const row = await db
    .selectFrom('users')
    .select('id')
    .where(sql<string>`lower(email)`, '=', email.toLowerCase())
    .executeTakeFirst();
  return row !== undefined;
}

/** The new e-mail a code of the account was sent to (the code's row is the caller's, locked by using it). */
export async function findCodeEmail(
  db: Executor,
  userId: string,
  purpose: EmailCodePurpose
): Promise<string | undefined> {
  const row = await db
    .selectFrom('email_codes')
    .select('email')
    .where('user_id', '=', userId)
    .where('purpose', '=', purpose)
    .executeTakeFirst();
  return row?.email;
}

/** Gives the account the e-mail, confirmed by the code that was mailed to it; the row as it is stored. */
export function setConfirmedEmail(
  db: Executor,
  userId: string,
  change: { email: string; at: Date }
): Promise<ProfileRow | undefined> {
  return db
    .updateTable('users')
    .set({ email: change.email, email_confirmed_at: change.at })
    .where('id', '=', userId)
    .returning(PROFILE_COLUMNS)
    .executeTakeFirst();
}

export async function setPhotoOfUser(db: Executor, userId: string, photoId: string): Promise<void> {
  await db.updateTable('users').set({ photo_id: photoId }).where('id', '=', userId).execute();
}
