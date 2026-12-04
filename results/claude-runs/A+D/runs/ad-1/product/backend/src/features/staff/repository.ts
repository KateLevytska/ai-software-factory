// Queries on staff accounts (receptionists and admins). Never opens a transaction.
import type { Executor } from '../../core/db.ts';
import { Role, UserStatus } from '../../core/security.ts';

export interface StaffRow {
  readonly id: string;
  readonly first_name: string | null;
  readonly last_name: string | null;
  readonly email: string;
  readonly role: Role;
  readonly status: UserStatus;
  readonly created_at: Date;
  readonly last_sign_in_at: Date | null;
  readonly hotel_id: string | null;
  readonly hotel_name: string | null;
}

const STAFF_ROLES: readonly Role[] = [Role.Receptionist, Role.Admin];

function selectStaff(db: Executor) {
  return db
    .selectFrom('users')
    .leftJoin('receptionist_hotels', 'receptionist_hotels.user_id', 'users.id')
    .leftJoin('hotels', 'hotels.id', 'receptionist_hotels.hotel_id')
    .select([
      'users.id',
      'users.first_name',
      'users.last_name',
      'users.email',
      'users.role',
      'users.status',
      'users.created_at',
      'users.last_sign_in_at',
      'hotels.id as hotel_id',
      'hotels.name as hotel_name',
    ])
    .where('users.role', 'in', STAFF_ROLES);
}

/** The staff, archived ones apart, newest first. */
export async function listStaff(db: Executor, archived: boolean): Promise<StaffRow[]> {
  return selectStaff(db)
    .where('users.status', archived ? '=' : '<>', UserStatus.Archived)
    .orderBy('users.created_at', 'desc')
    .orderBy('users.id')
    .execute();
}

export async function findStaff(db: Executor, id: string): Promise<StaffRow | undefined> {
  return selectStaff(db).where('users.id', '=', id).executeTakeFirst();
}

/** The staff accounts named, locked with every active admin: the last-admin rule is checked on them. */
export async function lockStaff(
  db: Executor,
  ids: readonly string[]
): Promise<{ id: string; role: Role; status: UserStatus; password_hash: string | null }[]> {
  return db
    .selectFrom('users')
    .select(['id', 'role', 'status', 'password_hash'])
    .where('role', 'in', STAFF_ROLES)
    .where(eb =>
      eb.or([
        eb('id', 'in', ids),
        eb.and([eb('role', '=', Role.Admin), eb('status', '=', UserStatus.Active)]),
      ])
    )
    .orderBy('id')
    .forUpdate()
    .execute();
}

export async function setStatus(
  db: Executor,
  change: { ids: readonly string[]; status: UserStatus }
): Promise<void> {
  await db
    .updateTable('users')
    .set({ status: change.status })
    .where('id', 'in', change.ids)
    .execute();
}

export async function hasHotel(db: Executor, id: string): Promise<boolean> {
  const row = await db
    .selectFrom('hotels')
    .select('id')
    .where('id', '=', id)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();
  return Boolean(row);
}
