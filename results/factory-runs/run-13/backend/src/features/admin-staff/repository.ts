import { sql, type ExpressionBuilder, type OrderByDirection, type RawBuilder } from 'kysely';
import { UserStatus, type Database } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import { insertHotelAssignmentRows, selectLiveAssignments } from '../../core/hotel-assignments.ts';
import { buildContainsPattern, type PageWindow } from '../../core/page.ts';
import { Role } from '../../core/security.ts';
import { FULL_NAME_SQL } from '../../core/user-name-sql.ts';
import { StaffSort } from './schemas.ts';

export interface StaffRow {
  readonly id: string;
  readonly email: string;
  readonly role: Role;
  readonly status: UserStatus;
  readonly first_name: string | null;
  readonly last_name: string | null;
  readonly created_at: Date;
  readonly last_sign_in_at: Date | null;
}

const STAFF_COLUMNS = [
  'users.id',
  'users.email',
  'users.role',
  'users.status',
  'users.first_name',
  'users.last_name',
  'users.created_at',
  'users.last_sign_in_at',
] as const;

/** The values of a new member of staff: an account that has no password until the invitation is accepted. */
interface NewStaffMember {
  readonly email: string;
  readonly role: Role.Receptionist | Role.Admin;
}

/** One account per e-mail, whatever its letter case: `uq_users_email` refuses a second (409). */
export function insertInvitedMember(db: Executor, member: NewStaffMember): Promise<StaffRow> {
  return db
    .insertInto('users')
    .values({
      email: member.email,
      role: member.role,
      status: UserStatus.Invited,
      password_hash: null,
      first_name: null,
      last_name: null,
      phone: null,
      email_confirmed_at: null,
      photo_id: null,
      last_sign_in_at: null,
    })
    .returning([
      'id',
      'email',
      'role',
      'status',
      'first_name',
      'last_name',
      'created_at',
      'last_sign_in_at',
    ])
    .executeTakeFirstOrThrow();
}

/** The hotels, not deleted, among these ids, locked so that none is deleted while the assignment is made. */
export function lockLiveHotels(
  db: Executor,
  hotelIds: readonly string[]
): Promise<{ id: string; name: string }[]> {
  return db
    .selectFrom('hotels')
    .select(['id', 'name'])
    .where('id', 'in', [...hotelIds])
    .where('deleted_at', 'is', null)
    .orderBy('id')
    .forShare()
    .execute();
}

export function insertStaffAssignments(
  db: Executor,
  member: { readonly userId: string; readonly hotelIds: readonly string[] }
): Promise<void> {
  return insertHotelAssignmentRows(
    db,
    member.hotelIds.map(hotelId => ({ hotel_id: hotelId, user_id: member.userId }))
  );
}

/** What the list is filtered by: the archive or the staff, a part of the text and the statuses. */
export interface StaffFilter {
  readonly archived: boolean;
  readonly search: string | undefined;
  readonly statuses: readonly UserStatus[];
}

const buildFilter = (filter: StaffFilter) => (eb: ExpressionBuilder<Database, 'users'>) => {
  const conditions = [
    eb('users.role', 'in', [Role.Receptionist, Role.Admin]),
    filter.archived
      ? eb('users.status', '=', UserStatus.Archived)
      : eb('users.status', '<>', UserStatus.Archived),
  ];
  if (filter.statuses.length) conditions.push(eb('users.status', 'in', [...filter.statuses]));
  if (filter.search) {
    const pattern = buildContainsPattern(filter.search);
    conditions.push(
      eb.or([
        eb('users.email', 'ilike', pattern),
        eb(FULL_NAME_SQL, 'ilike', pattern),
        eb.exists(
          eb
            .selectFrom('hotel_receptionists')
            .innerJoin('hotels', 'hotels.id', 'hotel_receptionists.hotel_id')
            .select(sql<number>`1`.as('one'))
            .whereRef('hotel_receptionists.user_id', '=', 'users.id')
            .where('hotels.deleted_at', 'is', null)
            .where('hotels.name', 'ilike', pattern)
        ),
      ])
    );
  }
  return eb.and(conditions);
};

/** The first hotel's name of the member, the key the list is sorted by hotel with. */
const FIRST_HOTEL_NAME = sql<string | null>`(
  SELECT min(hotels.name) FROM hotel_receptionists
  JOIN hotels ON hotels.id = hotel_receptionists.hotel_id
  WHERE hotel_receptionists.user_id = users.id AND hotels.deleted_at IS NULL
)`;

/** How a StaffSort orders: by which expression and in which direction. */
interface SortOrder {
  readonly expression: RawBuilder<string | Date | null>;
  readonly direction: OrderByDirection;
}

const buildSortOrder = (
  expression: RawBuilder<string | Date | null>,
  direction: OrderByDirection
): SortOrder => ({ expression, direction });

const NAME = sql<string>`lower(${FULL_NAME_SQL})`;
const EMAIL = sql<string>`lower(users.email)`;
const ROLE = sql<string>`users.role`;
const CREATED_AT = sql<Date>`users.created_at`;
const STATUS = sql<string>`users.status`;
const LAST_SIGN_IN_AT = sql<Date | null>`users.last_sign_in_at`;

/** The order of every value of the contract's StaffSort: the compiler demands each one. */
const SORT_ORDERS: Readonly<Record<StaffSort, SortOrder>> = {
  [StaffSort.NameAsc]: buildSortOrder(NAME, 'asc'),
  [StaffSort.NameDesc]: buildSortOrder(NAME, 'desc'),
  [StaffSort.EmailAsc]: buildSortOrder(EMAIL, 'asc'),
  [StaffSort.EmailDesc]: buildSortOrder(EMAIL, 'desc'),
  [StaffSort.RoleAsc]: buildSortOrder(ROLE, 'asc'),
  [StaffSort.RoleDesc]: buildSortOrder(ROLE, 'desc'),
  [StaffSort.HotelAsc]: buildSortOrder(FIRST_HOTEL_NAME, 'asc'),
  [StaffSort.HotelDesc]: buildSortOrder(FIRST_HOTEL_NAME, 'desc'),
  [StaffSort.CreatedAtAsc]: buildSortOrder(CREATED_AT, 'asc'),
  [StaffSort.CreatedAtDesc]: buildSortOrder(CREATED_AT, 'desc'),
  [StaffSort.StatusAsc]: buildSortOrder(STATUS, 'asc'),
  [StaffSort.StatusDesc]: buildSortOrder(STATUS, 'desc'),
  [StaffSort.LastSignInAtAsc]: buildSortOrder(LAST_SIGN_IN_AT, 'asc'),
  [StaffSort.LastSignInAtDesc]: buildSortOrder(LAST_SIGN_IN_AT, 'desc'),
};

/** A page of the staff in the order asked for, ties by id so that no row is on two pages. */
export function listStaffRows(
  db: Executor,
  request: { readonly filter: StaffFilter; readonly sort: StaffSort; readonly window: PageWindow }
): Promise<StaffRow[]> {
  const { expression, direction } = SORT_ORDERS[request.sort];
  return db
    .selectFrom('users')
    .select(STAFF_COLUMNS)
    .where(buildFilter(request.filter))
    .orderBy(expression, direction)
    .orderBy('users.id')
    .limit(request.window.limit)
    .offset(request.window.offset)
    .execute();
}

export async function countStaffRows(db: Executor, filter: StaffFilter): Promise<number> {
  const row = await db
    .selectFrom('users')
    .select(sql<number>`count(*)::int`.as('total'))
    .where(buildFilter(filter))
    .executeTakeFirstOrThrow();
  return row.total;
}

/** The hotels, not deleted, each of these members serves, by name. */
export function listHotelsOfMembers(
  db: Executor,
  userIds: readonly string[]
): Promise<{ user_id: string; id: string; name: string }[]> {
  if (!userIds.length) return Promise.resolve([]);
  return selectLiveAssignments(db, userIds)
    .select(['hotel_receptionists.user_id', 'hotels.id', 'hotels.name'])
    .orderBy('hotels.name')
    .orderBy('hotels.id')
    .execute();
}

/** A member of staff as a status change reads it: whether the invitation was ever accepted says what unblocking returns to. */
export interface LockedMember {
  readonly id: string;
  readonly role: Role;
  readonly status: UserStatus;
  readonly neverAccepted: boolean;
}

/**
 * The accounts asked for and every active admin, locked in one statement in id order: two changes
 * of the staff wait for each other here, never deadlock, and the last-admin count that follows
 * cannot change under them (BKG-STAFF-001).
 */
export function lockMembersAndActiveAdmins(
  db: Executor,
  ids: readonly string[]
): Promise<LockedMember[]> {
  return db
    .selectFrom('users')
    .select(['id', 'role', 'status', sql<boolean>`password_hash IS NULL`.as('neverAccepted')])
    .where('role', 'in', [Role.Receptionist, Role.Admin])
    .where(eb =>
      eb.or([
        eb('id', 'in', [...ids]),
        eb.and([eb('role', '=', Role.Admin), eb('status', '=', UserStatus.Active)]),
      ])
    )
    .orderBy('id')
    .forUpdate()
    .execute();
}

/** How many admins are ACTIVE besides these accounts. */
export async function countActiveAdminsBesides(
  db: Executor,
  ids: readonly string[]
): Promise<number> {
  const row = await db
    .selectFrom('users')
    .select(sql<number>`count(*)::int`.as('total'))
    .where('role', '=', Role.Admin)
    .where('status', '=', UserStatus.Active)
    .where('id', 'not in', [...ids])
    .executeTakeFirstOrThrow();
  return row.total;
}

export async function setMemberStatus(
  db: Executor,
  change: { readonly ids: readonly string[]; readonly status: UserStatus }
): Promise<void> {
  if (!change.ids.length) return;
  await db
    .updateTable('users')
    .set({ status: change.status })
    .where('id', 'in', [...change.ids])
    .execute();
}

export function listStaffRowsByIds(db: Executor, ids: readonly string[]): Promise<StaffRow[]> {
  return db
    .selectFrom('users')
    .select(STAFF_COLUMNS)
    .where('users.id', 'in', [...ids])
    .orderBy(sql`lower(${FULL_NAME_SQL})`)
    .orderBy('users.id')
    .execute();
}
