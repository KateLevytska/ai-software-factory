// Staff accounts (BKG-STAFF-001): admins invite receptionists (each at their hotel) and admins, and
// block, unblock and archive them, many at once; the whole request is refused when one of them
// breaks a rule: never oneself, never the last active admin, never back from the archive.
import type { Deps } from '../../core/deps.ts';
import { NOT_FOUND_TEXTS } from '../../core/hotel.ts';
import { Conflict, FieldViolation, NotFound } from '../../core/errors.ts';
import { RuleId } from '../../core/rule-id.ts';
import { Role, UserStatus, type Principal } from '../../core/security.ts';
import { runTransaction } from '../../core/transactions.ts';
import { endSessions, createInvitedStaff } from '../account/service.ts';
import {
  findStaff,
  hasHotel,
  listStaff,
  lockStaff,
  setStatus,
  type StaffRow,
} from './repository.ts';
import type { StaffInput, StaffMember } from './schemas.ts';

/** What an admin does to accounts. */
export enum StaffAction {
  Block = 'BLOCK',
  Unblock = 'UNBLOCK',
  Archive = 'ARCHIVE',
}

const TEXTS = {
  notStaff: 'Staff are receptionists or admins.',
  needsHotel: 'Choose the hotel of the receptionist.',
  adminNoHotel: 'An admin works at no hotel.',
  unknownStaff: 'There is no such member of staff.',
  self: 'You cannot block or archive yourself.',
  lastAdmin: 'The last active admin cannot be blocked or archived.',
  archived: 'An archived account never comes back.',
  notBlocked: 'Only a blocked account can be unblocked.',
} as const;

/** The states an action takes an account from, and the state it leaves it in. */
const ACTIONS: Readonly<Record<StaffAction, { from: readonly string[]; endsSessions: boolean }>> = {
  [StaffAction.Block]: { from: [UserStatus.Active, UserStatus.Invited], endsSessions: true },
  [StaffAction.Unblock]: { from: [UserStatus.Blocked], endsSessions: false },
  [StaffAction.Archive]: {
    from: [UserStatus.Active, UserStatus.Invited, UserStatus.Blocked],
    endsSessions: true,
  },
};

const ACTION_STATUS: Readonly<Record<StaffAction, UserStatus>> = {
  [StaffAction.Block]: UserStatus.Blocked,
  [StaffAction.Unblock]: UserStatus.Active,
  [StaffAction.Archive]: UserStatus.Archived,
};

function toStaffMember(row: StaffRow): StaffMember {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    role: row.role,
    hotelId: row.hotel_id,
    hotelName: row.hotel_name,
    addedAt: row.created_at.toISOString(),
    status: row.status,
    lastSignInAt: row.last_sign_in_at?.toISOString() ?? null,
  };
}

export async function listStaffMembers(deps: Deps, archived: boolean): Promise<StaffMember[]> {
  return (await listStaff(deps.db, archived)).map(toStaffMember);
}

/** Invites a receptionist of a hotel or an admin by e-mail (BKG-STAFF-001). */
export async function addStaffMember(deps: Deps, input: StaffInput): Promise<StaffMember> {
  const hotelId = input.hotelId ?? null;
  if (input.role === Role.Customer)
    throw new FieldViolation('role', TEXTS.notStaff, RuleId.BkgStaff001);
  const receptionist = input.role === Role.Receptionist;
  if (receptionist && !hotelId)
    throw new FieldViolation('hotelId', TEXTS.needsHotel, RuleId.BkgStaff001);
  if (!receptionist && hotelId)
    throw new FieldViolation('hotelId', TEXTS.adminNoHotel, RuleId.BkgStaff001);
  if (hotelId && !(await hasHotel(deps.db, hotelId)))
    throw new FieldViolation('hotelId', NOT_FOUND_TEXTS.hotel, RuleId.BkgStaff001);
  const id = await createInvitedStaff(deps, { email: input.email, role: input.role, hotelId });
  const row = await findStaff(deps.db, id);
  if (!row) throw new NotFound(TEXTS.unknownStaff);
  return toStaffMember(row);
}

type LockedStaff = Awaited<ReturnType<typeof lockStaff>>[number];

/** The reason the action breaks a rule for the accounts, or null when it does not. */
function findBrokenRule(
  request: { admin: Principal; action: StaffAction; ids: readonly string[] },
  locked: readonly LockedStaff[]
): string | null {
  const targets = locked.filter(account => request.ids.includes(account.id));
  if (targets.length !== request.ids.length) return TEXTS.unknownStaff;
  const removing = request.action !== StaffAction.Unblock;
  if (removing && request.ids.includes(request.admin.id)) return TEXTS.self;
  if (targets.some(account => account.status === UserStatus.Archived)) return TEXTS.archived;
  if (targets.some(account => !ACTIONS[request.action].from.includes(account.status)))
    return TEXTS.notBlocked;
  const adminsLeft = locked.filter(
    account =>
      account.role === Role.Admin &&
      account.status === UserStatus.Active &&
      !request.ids.includes(account.id)
  );
  return removing && adminsLeft.length === 0 ? TEXTS.lastAdmin : null;
}

/** Blocks, unblocks or archives the accounts, all or none; blocking ends their sessions. */
export async function changeStaffStatus(
  deps: Deps,
  request: { admin: Principal; action: StaffAction; ids: readonly string[] }
): Promise<void> {
  await runTransaction(deps.db, async trx => {
    const locked = await lockStaff(trx, request.ids);
    const broken = findBrokenRule(request, locked);
    if (broken === TEXTS.unknownStaff) throw new NotFound(broken, RuleId.BkgStaff001);
    if (broken) throw new Conflict(broken, RuleId.BkgStaff001);
    const invited = locked.filter(
      account => request.ids.includes(account.id) && account.password_hash === null
    );
    const status = ACTION_STATUS[request.action];
    await setStatus(trx, { ids: request.ids, status });
    if (status === UserStatus.Active && invited.length)
      await setStatus(trx, { ids: invited.map(account => account.id), status: UserStatus.Invited });
    if (ACTIONS[request.action].endsSessions) await endSessions(deps, trx, request.ids);
  });
}
