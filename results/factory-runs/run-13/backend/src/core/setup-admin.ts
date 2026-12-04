// The first admin of an installation (`scripts/setup.ts`): without one nobody can add staff or hotels.
import { Value } from '@sinclair/typebox/value';
import { sql } from 'kysely';
import { EmailField, findPasswordProblems } from './formats.ts';
import type { Config } from './config.ts';
import { UserStatus } from './db-schema.ts';
import type { Executor } from './db.ts';
import { hashPassword } from './passwords.ts';
import { Role } from './security.ts';

/** The account has no name in the environment; the admin changes it in their profile. */
const ADMIN_NAME = 'Admin';
/** Any number: the setups of one database take turns on the lock that has it. */
const SETUP_LOCK_KEY = 4_242_001;

export enum AdminSetup {
  Created = 'created',
  AlreadyThere = 'already-there',
}

/** The settings of the first admin, as `Config` reads them from the environment. */
type AdminSettings = Pick<Config, 'adminEmail' | 'adminPassword'>;

/** The e-mail and the password of the settings; an Error in words when either is missing or breaks BKG-AUTH-002 or BKG-AUTH-003. */
function readAdminAccount({ adminEmail, adminPassword }: AdminSettings): {
  email: string;
  password: string;
} {
  if (!adminEmail || !adminPassword)
    throw new Error('The first admin cannot be created: set ADMIN_EMAIL and ADMIN_PASSWORD.');
  const passwordProblems = findPasswordProblems(adminPassword);
  const problems = [
    ...(Value.Check(EmailField, adminEmail)
      ? []
      : ['ADMIN_EMAIL is not an e-mail address of the accepted format']),
    ...(passwordProblems.length ? [`ADMIN_PASSWORD needs ${passwordProblems.join('; ')}`] : []),
  ];
  if (problems.length)
    throw new Error(`The first admin cannot be created: ${problems.join('. ')}.`);
  return { email: adminEmail, password: adminPassword };
}

/**
 * Creates one ACTIVE admin when there is none; running it again creates no second. Run it in a
 * transaction: the lock holds until it ends, so two setups at once create one admin, not two.
 */
export async function createFirstAdmin(
  db: Executor,
  settings: AdminSettings,
  now: Date
): Promise<AdminSetup> {
  await sql`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`.execute(db);
  const admin = await db
    .selectFrom('users')
    .select('id')
    .where('role', '=', Role.Admin)
    .where('status', '=', UserStatus.Active)
    .limit(1)
    .executeTakeFirst();
  if (admin) return AdminSetup.AlreadyThere;
  const account = readAdminAccount(settings);
  await db
    .insertInto('users')
    .values({
      email: account.email,
      password_hash: await hashPassword(account.password),
      role: Role.Admin,
      status: UserStatus.Active,
      first_name: ADMIN_NAME,
      last_name: ADMIN_NAME,
      email_confirmed_at: now,
    })
    .execute();
  return AdminSetup.Created;
}
