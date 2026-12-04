// UC-12: the signed-in user's own profile (BKG-AUTH-001: always the principal's account, never an id
// from the request). The photo is stored by the photos feature; here it is given to the account.
import { endSessionsOfUser, setPasswordHash } from '../../core/credentials.ts';
import type { Deps } from '../../core/deps.ts';
import { EmailCodePurpose, EmailKind } from '../../core/db-schema.ts';
import {
  buildWrongCodeViolation,
  CODE_MINUTES,
  issueEmailCode,
  useEmailCode,
} from '../../core/email-codes.ts';
import { NotFound, RuleViolation } from '../../core/errors.ts';
import type { Mail } from '../../core/mailer.ts';
import { hashPassword, verifyPassword } from '../../core/passwords.ts';
import type { Principal } from '../../core/security.ts';
import { buildEmailTakenConflict, runTransaction } from '../../core/transactions.ts';
import { deletePhoto, describePhoto, savePhoto } from '../photos/service.ts';
import {
  findCodeEmail,
  findProfileRow,
  isEmailTaken,
  lockUserRow,
  setConfirmedEmail,
  setPhotoOfUser,
  updateProfileRow,
  type ProfileRow,
} from './repository.ts';
import type {
  EmailChange,
  EmailChangeCode,
  PasswordChange,
  Profile,
  ProfileUpdate,
} from './schemas.ts';

const NO_SUCH_ACCOUNT = 'There is no such account.';
const CURRENT_DOES_NOT_MATCH = 'The current password is not right.';

/** The contract's `Profile` of a stored row; the photo only when the account has one. */
function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    firstName: row.first_name ?? '',
    lastName: row.last_name ?? '',
    email: row.email,
    emailConfirmed: row.email_confirmed_at !== null,
    phone: row.phone,
    ...(row.photo_id ? { photo: describePhoto(row.photo_id) } : {}),
  };
}

export async function getProfile(deps: Deps, principal: Principal): Promise<Profile> {
  const row = await findProfileRow(deps.db, principal.id);
  if (!row) throw new NotFound(NO_SUCH_ACCOUNT);
  return toProfile(row);
}

/** Saves the names and the phone in one statement: all three or, when one is refused, none. */
export async function updateProfile(
  deps: Deps,
  principal: Principal,
  input: ProfileUpdate
): Promise<Profile> {
  const row = await updateProfileRow(deps.db, principal.id, input);
  if (!row) throw new NotFound(NO_SUCH_ACCOUNT);
  return toProfile(row);
}

/**
 * Gives the account a new photo and removes the one it had, so the old paths are 404 (DEF-ACC-11).
 * The account's row is locked while the photo is exchanged: of two replacements at once each
 * removes the photo it replaced, and one photo is left. A photo nothing names is removed again.
 */
export async function replacePhoto(
  deps: Deps,
  principal: Principal,
  bytes: Buffer | undefined
): Promise<Profile> {
  const photo = await savePhoto(deps, bytes);
  let former: string | null;
  try {
    former = await runTransaction(deps.db, async trx => {
      const locked = await lockUserRow(trx, principal.id);
      await setPhotoOfUser(trx, principal.id, photo.id);
      return locked?.photo_id ?? null;
    });
  } catch (error) {
    await deletePhoto(deps, photo.id);
    throw error;
  }
  if (former) await deletePhoto(deps, former);
  return getProfile(deps, principal);
}

const buildEmailChangeMail = (to: string, code: string): Mail => ({
  to,
  kind: EmailKind.EmailChangeCode,
  subject: 'Confirm your new e-mail',
  text: `Your confirmation code is ${code}. It is valid for ${CODE_MINUTES} minutes.`,
  code,
});

/**
 * UC-12, DEF-ACC-09: a code to the new e-mail; the account keeps the former one until the code is
 * used. A repeated request replaces the code (one row per account and purpose). An e-mail that has
 * an account is a 409 here; the unique constraint holds it again when the code is used.
 */
export async function startEmailChange(
  deps: Deps,
  principal: Principal,
  input: EmailChange
): Promise<void> {
  const code = await runTransaction(deps.db, async trx => {
    if (await isEmailTaken(trx, input.email)) throw buildEmailTakenConflict();
    return issueEmailCode(trx, deps, {
      userId: principal.id,
      purpose: EmailCodePurpose.EmailChange,
      email: input.email,
    });
  });
  await deps.mailer.send(buildEmailChangeMail(input.email, code));
}

/**
 * Changes the e-mail to the one the code was sent to. The code's row is locked, so it is used once;
 * a wrong try is committed before the 422. Another account that took the e-mail meanwhile makes
 * `uq_users_email` refuse the update: the 409, and the code stays unused.
 */
export async function confirmEmailChange(
  deps: Deps,
  principal: Principal,
  input: EmailChangeCode
): Promise<Profile> {
  const row = await runTransaction(deps.db, async trx => {
    const isAccepted = await useEmailCode(trx, deps, {
      userId: principal.id,
      purpose: EmailCodePurpose.EmailChange,
      code: input.code,
    });
    const email = isAccepted
      ? await findCodeEmail(trx, principal.id, EmailCodePurpose.EmailChange)
      : undefined;
    if (!email) return null;
    return setConfirmedEmail(trx, principal.id, { email, at: deps.clock.now() });
  });
  if (row === null) throw buildWrongCodeViolation();
  if (!row) throw new NotFound(NO_SUCH_ACCOUNT);
  return toProfile(row);
}

/**
 * Sets the new password when the current one is right, and ends the account's other sessions
 * (DEF-ACC-05). The account's row is locked while the current password is compared, so of two
 * changes with the same current password only the first is accepted (BKG-AUTH-003).
 */
export async function changePassword(
  deps: Deps,
  principal: Principal,
  input: PasswordChange
): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  await runTransaction(deps.db, async trx => {
    const locked = await lockUserRow(trx, principal.id);
    if (
      !locked?.password_hash ||
      !(await verifyPassword(input.currentPassword, locked.password_hash))
    )
      throw new RuleViolation(CURRENT_DOES_NOT_MATCH, undefined, [
        { field: 'currentPassword', message: CURRENT_DOES_NOT_MATCH },
      ]);
    await setPasswordHash(trx, principal.id, passwordHash);
    await endSessionsOfUser(trx, {
      userId: principal.id,
      at: deps.clock.realNow(),
      exceptSessionId: principal.sessionId,
    });
  });
}
