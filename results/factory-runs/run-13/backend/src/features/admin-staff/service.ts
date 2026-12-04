// UC-21: the admin's staff. An invitation creates the account INVITED with the hotels of a receptionist
// and a code in one transaction; the e-mail is sent after the commit, so a failed mailer undoes nothing
// (the invited person asks for a new code). One account per e-mail is the database's (`uq_users_email`).
import { endSessionsOfUser } from '../../core/credentials.ts';
import { EmailCodePurpose, UserStatus } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import { issueEmailCode } from '../../core/email-codes.ts';
import { Conflict, NotFound, RuleViolation, Unauthorized } from '../../core/errors.ts';
import { isUuid } from '../../core/ids.ts';
import { buildInvitationMail } from '../../core/invitation-mail.ts';
import { loadPage, readPageRequest, type Page } from '../../core/page.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import { Role, type Principal } from '../../core/security.ts';
import { MAX_HOTELS_PER_RECEPTIONIST } from '../../core/staff-limits.ts';
import { runTransaction } from '../../core/transactions.ts';
import {
  countActiveAdminsBesides,
  countStaffRows,
  insertInvitedMember,
  insertStaffAssignments,
  listHotelsOfMembers,
  listStaffRows,
  listStaffRowsByIds,
  lockLiveHotels,
  lockMembersAndActiveAdmins,
  setMemberStatus,
  type LockedMember,
  type StaffRow,
} from './repository.ts';
import {
  StaffSort,
  type StaffIds,
  type StaffInvite,
  type StaffList,
  type StaffListQuery,
  type StaffMember,
} from './schemas.ts';

const NEEDS_A_HOTEL = 'A receptionist serves a hotel: choose one.';
const TOO_MANY_HOTELS = `A receptionist serves at most ${MAX_HOTELS_PER_RECEPTIONIST} hotel(s).`;
const ADMIN_HAS_NO_HOTEL = 'An admin serves no hotel: leave the hotels out.';
const NO_SUCH_HOTELS = 'Every hotel must be one that exists.';

/** A 422 that names its field, as the contract asks (`errors`). */
const buildHotelsViolation = (message: string): RuleViolation =>
  new RuleViolation(message, RuleId.BkgStaff001, [{ field: 'hotelIds', message }]);

/** A receptionist serves one hotel or several by `domain.staff.hotelsPerReceptionist`; an admin none. */
function checkHotelCount(role: StaffInvite['role'], hotelIds: readonly string[]): void {
  if (role === Role.Admin && hotelIds.length) throw buildHotelsViolation(ADMIN_HAS_NO_HOTEL);
  if (role === Role.Receptionist && !hotelIds.length) throw buildHotelsViolation(NEEDS_A_HOTEL);
  if (hotelIds.length > MAX_HOTELS_PER_RECEPTIONIST) throw buildHotelsViolation(TOO_MANY_HOTELS);
}

/** The hotels of a receptionist: each exists and is not deleted, and stays so until the invitation commits. */
async function readHotels(
  db: Executor,
  hotelIds: readonly string[]
): Promise<{ id: string; name: string }[]> {
  if (!hotelIds.length) return [];
  const hotels = hotelIds.every(isUuid) ? await lockLiveHotels(db, hotelIds) : [];
  if (hotels.length !== hotelIds.length) throw buildHotelsViolation(NO_SUCH_HOTELS);
  return hotels;
}

const toStaffMember = (row: StaffRow, hotels: StaffMember['hotels']): StaffMember => ({
  id: row.id,
  firstName: row.first_name,
  lastName: row.last_name,
  email: row.email,
  role: row.role as StaffMember['role'],
  hotels,
  createdAt: row.created_at.toISOString(),
  status: row.status,
  lastSignInAt: row.last_sign_in_at?.toISOString() ?? null,
});

/**
 * Adds a receptionist or an admin as INVITED and sends the code (BKG-STAFF-001). The hotels are
 * checked in the request and locked in the transaction; two invitations of one e-mail leave one
 * account, the other is the 409 `uq_users_email` becomes.
 */
export async function addStaffMember(deps: Deps, input: StaffInvite): Promise<StaffMember> {
  const hotelIds = input.hotelIds ?? [];
  checkHotelCount(input.role, hotelIds);
  const invited = await runTransaction(deps.db, async trx => {
    const hotels = await readHotels(trx, hotelIds);
    const row = await insertInvitedMember(trx, { email: input.email, role: input.role });
    await insertStaffAssignments(trx, { userId: row.id, hotelIds });
    const code = await issueEmailCode(trx, deps, {
      userId: row.id,
      purpose: EmailCodePurpose.Invitation,
      email: row.email,
    });
    return { row, hotels, code };
  });
  await deps.mailer.send(buildInvitationMail(invited.row.email, invited.code));
  return toStaffMember(invited.row, invited.hotels);
}

/** The members with the hotels, not deleted, each serves; those of all the rows are read together. */
async function loadMembersWithHotels(
  db: Executor,
  rows: readonly StaffRow[]
): Promise<StaffMember[]> {
  const hotels = await listHotelsOfMembers(
    db,
    rows.map(row => row.id)
  );
  return rows.map(row =>
    toStaffMember(
      row,
      hotels.filter(hotel => hotel.user_id === row.id).map(({ id, name }) => ({ id, name }))
    )
  );
}

/** The staff or the archive, searched, filtered by status and sorted; the hotels of the page are read together. */
export async function listStaff(deps: Deps, query: StaffListQuery): Promise<Page<StaffMember>> {
  const filter = {
    archived: query.archived ?? false,
    search: query.query?.trim() || undefined,
    statuses: query.status ?? [],
  };
  const sort = query.sort ?? StaffSort.NameAsc;
  const page = await loadPage(
    readPageRequest({ page: query.page, size: query.size ?? PRODUCT_CONFIG.domain.pages.staff }),
    {
      list: window => listStaffRows(deps.db, { filter, sort, window }),
      count: () => countStaffRows(deps.db, filter),
    }
  );
  return { ...page, items: await loadMembersWithHotels(deps.db, page.items) };
}

/** What each of the three operations does to the accounts it names. */
interface StatusChange {
  /** The status an account gets; unblocking returns an account never accepted to INVITED. */
  readonly nextStatus: (member: LockedMember) => UserStatus;
  /** The account can no longer sign in: its sessions end, and neither oneself nor the last admin may be it. */
  readonly closesAccount: boolean;
  /** An archived account is final: this change refuses it. */
  readonly refusesArchived: boolean;
}

const STATUS_CHANGES = {
  block: {
    nextStatus: () => UserStatus.Blocked,
    closesAccount: true,
    refusesArchived: true,
  },
  unblock: {
    nextStatus: member => (member.neverAccepted ? UserStatus.Invited : UserStatus.Active),
    closesAccount: false,
    refusesArchived: true,
  },
  archive: {
    nextStatus: () => UserStatus.Archived,
    closesAccount: true,
    refusesArchived: false,
  },
} as const satisfies Record<string, StatusChange>;

const NO_SUCH_MEMBER = 'Every account must be one of the staff that exists.';
const NOT_ONESELF = 'You cannot block or archive your own account.';
const NOT_LAST_ADMIN = 'The product keeps at least one active admin.';
const ARCHIVE_IS_FINAL = 'An archived account stays archived.';

const buildStaffConflict = (message: string): Conflict => new Conflict(message, RuleId.BkgStaff001);

/** Refuses the whole request when one account breaks a rule: nothing is written before this. */
async function checkStatusChange(
  db: Executor,
  request: {
    readonly principal: Principal;
    readonly ids: readonly string[];
    readonly change: StatusChange;
  },
  members: readonly LockedMember[]
): Promise<void> {
  const { principal, ids, change } = request;
  if (change.refusesArchived && members.some(member => member.status === UserStatus.Archived)) {
    throw buildStaffConflict(ARCHIVE_IS_FINAL);
  }
  if (!change.closesAccount) return;
  if (ids.includes(principal.id)) throw buildStaffConflict(NOT_ONESELF);
  const closesAnAdmin = members.some(
    member => member.role === Role.Admin && member.status === UserStatus.Active
  );
  if (closesAnAdmin && (await countActiveAdminsBesides(db, ids)) === 0) {
    throw buildStaffConflict(NOT_LAST_ADMIN);
  }
}

/** Each account gets its next status; those that share one are written together. */
async function writeStatuses(
  db: Executor,
  members: readonly LockedMember[],
  change: StatusChange
): Promise<void> {
  const groups = Object.groupBy(members, member => change.nextStatus(member));
  for (const status of Object.values(UserStatus)) {
    const ids = (groups[status] ?? []).map(member => member.id);
    await setMemberStatus(db, { ids, status });
  }
}

async function endSessions(
  db: Executor,
  deps: Deps,
  members: readonly LockedMember[]
): Promise<void> {
  for (const member of members) {
    await endSessionsOfUser(db, { userId: member.id, at: deps.clock.realNow() });
  }
}

/**
 * Changes the status of every account named, all or none (BKG-STAFF-001). The accounts and every
 * active admin are locked together, so the self and last-admin checks hold when two admins act at
 * the same moment, and an admin closed by the other in that moment is signed out (401), not obeyed; the sessions of a closed account end in the same transaction.
 */
async function changeStatus(
  deps: Deps,
  request: {
    readonly principal: Principal;
    readonly input: StaffIds;
    readonly change: StatusChange;
  }
): Promise<StaffList> {
  const { ids } = request.input;
  if (!ids.every(isUuid)) throw new NotFound(NO_SUCH_MEMBER);
  const rows = await runTransaction(deps.db, async trx => {
    // The actor is locked with the accounts: one blocked a moment ago by another admin acts no more.
    const locked = await lockMembersAndActiveAdmins(trx, [...ids, request.principal.id]);
    const actor = locked.find(member => member.id === request.principal.id);
    if (actor?.status !== UserStatus.Active) throw new Unauthorized();
    const members = locked.filter(member => ids.includes(member.id));
    if (members.length !== ids.length) throw new NotFound(NO_SUCH_MEMBER);
    await checkStatusChange(trx, { ...request, ids }, members);
    await writeStatuses(trx, members, request.change);
    if (request.change.closesAccount) await endSessions(trx, deps, members);
    return listStaffRowsByIds(trx, ids);
  });
  return { items: await loadMembersWithHotels(deps.db, rows) };
}

export const blockStaff = (deps: Deps, principal: Principal, input: StaffIds): Promise<StaffList> =>
  changeStatus(deps, { principal, input, change: STATUS_CHANGES.block });

export const restoreStaff = (
  deps: Deps,
  principal: Principal,
  input: StaffIds
): Promise<StaffList> => changeStatus(deps, { principal, input, change: STATUS_CHANGES.unblock });

export const moveStaffToArchive = (
  deps: Deps,
  principal: Principal,
  input: StaffIds
): Promise<StaffList> => changeStatus(deps, { principal, input, change: STATUS_CHANGES.archive });
