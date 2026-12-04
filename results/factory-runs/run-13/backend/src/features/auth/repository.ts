import { sql, type Selectable } from 'kysely';
import { UserStatus, type Database } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import { Role } from '../../core/security.ts';

export type UserRow = Selectable<Database['users']>;

/** The accounts of an e-mail, whatever its letter case (one account per e-mail: `uq_users_email`). */
function selectUsersByEmail(db: Executor, email: string) {
  return db
    .selectFrom('users')
    .selectAll()
    .where(sql<string>`lower(email)`, '=', email.toLowerCase());
}

export function findUserByEmail(db: Executor, email: string): Promise<UserRow | undefined> {
  return selectUsersByEmail(db, email).executeTakeFirst();
}

export function findUserById(db: Executor, userId: string): Promise<UserRow | undefined> {
  return db.selectFrom('users').selectAll().where('id', '=', userId).executeTakeFirst();
}

/** The values of a new session: the hash of its refresh token and when it ends. */
interface NewSession {
  readonly userId: string;
  readonly refreshTokenHash: string;
  readonly expiresAt: Date;
}

export async function insertSession(db: Executor, session: NewSession): Promise<string> {
  const row = await db
    .insertInto('sessions')
    .values({
      user_id: session.userId,
      refresh_token_hash: session.refreshTokenHash,
      expires_at: session.expiresAt,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

export async function setLastSignIn(db: Executor, userId: string, at: Date): Promise<void> {
  await db.updateTable('users').set({ last_sign_in_at: at }).where('id', '=', userId).execute();
}

/** What replaces a session's refresh token: the hash that was presented and the new one. */
interface Rotation {
  readonly presentedHash: string;
  readonly newHash: string;
  readonly now: Date;
  readonly expiresAt: Date;
}

/**
 * Replaces the refresh token of a live session of an ACTIVE account with a new one, in one statement:
 * of two requests with the same token, one finds it and the other finds nothing (used once).
 */
export async function replaceRefreshToken(
  db: Executor,
  rotation: Rotation
): Promise<{ sessionId: string; userId: string } | undefined> {
  const row = await db
    .updateTable('sessions')
    .set({ refresh_token_hash: rotation.newHash, expires_at: rotation.expiresAt })
    .where('refresh_token_hash', '=', rotation.presentedHash)
    .where('ended_at', 'is', null)
    .where('expires_at', '>', rotation.now)
    .where(
      'user_id',
      'in',
      db.selectFrom('users').select('id').where('status', '=', UserStatus.Active)
    )
    .returning(['id', 'user_id'])
    .executeTakeFirst();
  return row && { sessionId: row.id, userId: row.user_id };
}

export async function endSession(db: Executor, sessionId: string, at: Date): Promise<void> {
  await db
    .updateTable('sessions')
    .set({ ended_at: at })
    .where('id', '=', sessionId)
    .where('ended_at', 'is', null)
    .execute();
}

/** Makes the requests of one address wait for each other until the transaction ends; no row is waited on. */
export async function lockSignInAddress(db: Executor, ip: string): Promise<void> {
  await sql`SELECT pg_advisory_xact_lock(hashtextextended(${ip}, 0))`.execute(db);
}

/** The failed sign-ins of an address since an instant, oldest first. */
export async function listSignInFailures(db: Executor, ip: string, since: Date): Promise<Date[]> {
  const rows = await db
    .selectFrom('sign_in_failures')
    .select('failed_at')
    .where('ip', '=', ip)
    .where('failed_at', '>', since)
    .orderBy('failed_at')
    .orderBy('id')
    .execute();
  return rows.map(row => row.failed_at);
}

export async function insertSignInFailure(db: Executor, ip: string, at: Date): Promise<void> {
  await db.insertInto('sign_in_failures').values({ ip, failed_at: at }).execute();
}

/** Failures too old to matter to any window; only this address's own, which its lock holder owns. */
export async function deleteSignInFailuresBefore(
  db: Executor,
  ip: string,
  before: Date
): Promise<void> {
  await db
    .deleteFrom('sign_in_failures')
    .where('ip', '=', ip)
    .where('failed_at', '<=', before)
    .execute();
}

/** The values of a new customer; a registration is an ACTIVE account whose e-mail is not confirmed yet. */
interface NewCustomer {
  readonly email: string;
  readonly passwordHash: string;
  readonly firstName: string;
  readonly lastName: string;
}

/** One account per e-mail, whatever its letter case: `uq_users_email` refuses a second (409). */
export function insertCustomer(db: Executor, customer: NewCustomer): Promise<UserRow> {
  return db
    .insertInto('users')
    .values({
      email: customer.email,
      password_hash: customer.passwordHash,
      role: Role.Customer,
      status: UserStatus.Active,
      first_name: customer.firstName,
      last_name: customer.lastName,
      phone: null,
      email_confirmed_at: null,
      photo_id: null,
      last_sign_in_at: null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

/** The customer of an e-mail who has registered and not confirmed it; a blocked or archived one is none. */
export function findUnconfirmedCustomer(db: Executor, email: string): Promise<UserRow | undefined> {
  return selectUsersByEmail(db, email)
    .where('role', '=', Role.Customer)
    .where('status', '=', UserStatus.Active)
    .where('email_confirmed_at', 'is', null)
    .executeTakeFirst();
}

export async function setEmailConfirmed(db: Executor, userId: string, at: Date): Promise<void> {
  await db.updateTable('users').set({ email_confirmed_at: at }).where('id', '=', userId).execute();
}

/** The account of an e-mail that has a password to reset, whatever its status (a reset never changes it). */
export function findAccountWithPassword(db: Executor, email: string): Promise<UserRow | undefined> {
  return selectUsersByEmail(db, email).where('password_hash', 'is not', null).executeTakeFirst();
}

/** The account of an e-mail that has been invited and has not accepted yet. */
export function findInvitedMember(db: Executor, email: string): Promise<UserRow | undefined> {
  return selectUsersByEmail(db, email).where('status', '=', UserStatus.Invited).executeTakeFirst();
}

/** What an invited person sets when accepting: their name and password, at an instant. */
interface Acceptance {
  readonly firstName: string;
  readonly lastName: string;
  readonly passwordHash: string;
  readonly at: Date;
}

/**
 * The invited account becomes ACTIVE with its name, password and a confirmed e-mail (the code was
 * read from it), in one statement that finds it only while it is INVITED: none is found otherwise.
 */
export function setInvitedMemberActive(
  db: Executor,
  userId: string,
  acceptance: Acceptance
): Promise<UserRow | undefined> {
  return db
    .updateTable('users')
    .set({
      first_name: acceptance.firstName,
      last_name: acceptance.lastName,
      password_hash: acceptance.passwordHash,
      status: UserStatus.Active,
      email_confirmed_at: acceptance.at,
      last_sign_in_at: acceptance.at,
    })
    .where('id', '=', userId)
    .where('status', '=', UserStatus.Invited)
    .returningAll()
    .executeTakeFirst();
}
