// Accounts: registration, one sign-in for every role (the role comes from the account, never from the
// client), sessions with refresh, the sign-in lockout, one-time codes (confirming an e-mail, a
// password reset, a change of e-mail, a staff invitation) and the own profile (DEF-ACC-*, DEF-SEC-*).
import type { Updateable } from 'kysely';
import type { Deps } from '../../core/deps.ts';
import type { Executor } from '../../core/db.ts';
import type { UsersTable } from '../../core/db-schema.ts';
import {
  Conflict,
  FieldViolation,
  Forbidden,
  TooManyAttempts,
  Unauthorized,
} from '../../core/errors.ts';
import { buildFileUrl } from '../../core/file-url.ts';
import {
  generateCode,
  generateToken,
  hashPassword,
  hashSecret,
  verifyPassword,
} from '../../core/crypto.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { RuleId } from '../../core/rule-id.ts';
import { issueToken, Role, UserStatus, type Principal } from '../../core/security.ts';
import { runTransaction } from '../../core/transactions.ts';
import { savePhoto } from '../uploads/service.ts';
import {
  addHotelAssignment,
  countSignInFailure,
  deleteSignInFailures,
  findActiveCustomer,
  findUserByEmail,
  findUserById,
  insertSession,
  insertUser,
  isSignInLocked,
  listUserHotels,
  closeSession,
  closeUserSessions,
  saveCode,
  takeCode,
  takeSession,
  updateUser,
  type UserRow,
} from './repository.ts';
import type {
  HotelRef,
  InvitationInput,
  Me,
  PasswordChangeInput,
  PasswordResetInput,
  ProfileInput,
  RegisterInput,
  Session,
  SignInInput,
} from './schemas.ts';

/** What a one-time code proves (DEF-ACC-07). */
enum CodePurpose {
  ConfirmEmail = 'CONFIRM_EMAIL',
  Reset = 'RESET_PASSWORD',
  ChangeEmail = 'CHANGE_EMAIL',
  Invitation = 'INVITATION',
}

/** Lifetimes of the session's tokens and of a code (D-11, D-15). */
const SESSION = {
  accessTokenSeconds: 900,
  refreshTokenDays: 7,
  codeMinutes: 30,
} as const;
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * The sign-in's answers are read by a person as they are (DEF-SEC-01/02: the attempts left, the
 * pause), so they are written in the product's language.
 */
const TEXTS = {
  wrongCredentials: (left: number) => `Невірний e-mail або пароль. Залишилось спроб: ${left}.`,
  locked: `Забагато невдалих спроб входу. Спробуйте через ${PRODUCT_CONFIG.security.lockout.minutes} хвилин.`,
  blocked: 'Обліковий запис заблоковано або архівовано. Зверніться до адміністратора.',
  confirmationDiffers: 'The passwords do not match.',
  wrongCode: 'The code is wrong or has expired. Ask for a new one.',
  emailTaken: 'An account with this e-mail already exists.',
  wrongCurrent: 'The current password is wrong.',
  sessionEnded: 'The session has ended. Sign in again.',
} as const;

const SUBJECTS: Readonly<Record<CodePurpose, string>> = {
  [CodePurpose.ConfirmEmail]: 'Підтвердження e-mail',
  [CodePurpose.Reset]: 'Відновлення пароля',
  [CodePurpose.ChangeEmail]: 'Зміна e-mail',
  [CodePurpose.Invitation]: 'Запрошення до команди',
};

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

function checkPasswordsMatch(password: string, confirmation: string): void {
  if (password !== confirmation)
    throw new FieldViolation('confirmPassword', TEXTS.confirmationDiffers);
}

/** The account as its owner reads it. */
async function buildMe(deps: Deps, user: UserRow): Promise<Me> {
  const hotels: HotelRef[] =
    user.role === Role.Receptionist ? await listUserHotels(deps.db, user.id) : [];
  return {
    id: user.id,
    email: user.email,
    emailConfirmed: user.email_confirmed,
    firstName: user.first_name,
    lastName: user.last_name,
    phone: user.phone,
    role: user.role,
    status: user.status,
    photoUrl: user.photo_key ? buildFileUrl(deps.config.publicUrl, user.photo_key) : null,
    hotels,
  };
}

/** Opens a session: a short access token and a refresh token kept as its digest (DEF-SEC-03). */
async function openSession(deps: Deps, db: Executor, user: UserRow): Promise<Session> {
  const now = deps.clock.getWallNow();
  const refreshToken = generateToken();
  const sessionId = await insertSession(db, {
    userId: user.id,
    refreshHash: hashSecret(refreshToken),
    expiresAt: new Date(now.getTime() + SESSION.refreshTokenDays * MS_PER_DAY),
  });
  const expiresAt = new Date(now.getTime() + SESSION.accessTokenSeconds * MS_PER_SECOND);
  const principal = { id: user.id, role: user.role, sessionId };
  return {
    accessToken: issueToken(deps.config.tokenSecret, principal, expiresAt),
    refreshToken,
    expiresIn: SESSION.accessTokenSeconds,
    user: await buildMe(deps, user),
  };
}

/** Sends a new code of the purpose to the address (it replaces the previous one, D-15). */
async function sendCode(
  deps: Deps,
  db: Executor,
  target: { user: UserRow; purpose: CodePurpose; to?: string }
): Promise<void> {
  const code = generateCode(PRODUCT_CONFIG.accounts.confirmationCodeDigits);
  const now = deps.clock.getWallNow();
  const to = target.to ?? target.user.email;
  await saveCode(db, {
    userId: target.user.id,
    purpose: target.purpose,
    codeHash: hashSecret(code),
    newEmail: target.to ?? null,
    expiresAt: new Date(now.getTime() + SESSION.codeMinutes * MS_PER_MINUTE),
  });
  await deps.mailer.send({
    to,
    subject: `${PRODUCT_CONFIG.identity.name}: ${SUBJECTS[target.purpose]}`,
    text: `Ваш код: ${code}. Він дійсний ${SESSION.codeMinutes} хвилин.`,
    sentAt: now,
  });
}

/** Uses a code of the purpose once; a wrong or expired code is 422 at the field `code`. */
async function useCode(
  deps: Deps,
  db: Executor,
  attempt: { user: UserRow | undefined; purpose: CodePurpose; code: string }
): Promise<{ user: UserRow; newEmail: string | null }> {
  const found =
    attempt.user &&
    (await takeCode(db, {
      userId: attempt.user.id,
      purpose: attempt.purpose,
      codeHash: hashSecret(attempt.code),
      now: deps.clock.getWallNow(),
    }));
  if (!attempt.user || !found) throw new FieldViolation('code', TEXTS.wrongCode);
  return { user: attempt.user, newEmail: found.newEmail };
}

export async function register(deps: Deps, input: RegisterInput): Promise<Session> {
  checkPasswordsMatch(input.password, input.confirmPassword);
  const email = normalizeEmail(input.email);
  if (await findUserByEmail(deps.db, email)) throw new Conflict(TEXTS.emailTaken);
  const passwordHash = await hashPassword(input.password);
  return runTransaction(deps.db, async trx => {
    const user = await insertUser(trx, {
      email,
      password_hash: passwordHash,
      first_name: input.firstName,
      last_name: input.lastName,
      role: Role.Customer,
      status: UserStatus.Active,
    });
    await sendCode(deps, trx, { user, purpose: CodePurpose.ConfirmEmail });
    return openSession(deps, trx, user);
  });
}

/** Counts a failure of the address and answers 401 with the attempts left (DEF-SEC-01, DEF-SEC-02). */
async function failSignIn(deps: Deps, ip: string): Promise<never> {
  const { failedSignIns, minutes } = PRODUCT_CONFIG.security.lockout;
  const now = deps.clock.getWallNow();
  const windowMs = minutes * MS_PER_MINUTE;
  const failures = await countSignInFailure(deps.db, {
    ip,
    now,
    windowStart: new Date(now.getTime() - windowMs),
    limit: failedSignIns,
    lockedUntil: new Date(now.getTime() + windowMs),
  });
  throw new Unauthorized(TEXTS.wrongCredentials(Math.max(0, failedSignIns - failures)));
}

/** One sign-in for every role: the role is the account's, returned with the session. */
export async function signIn(deps: Deps, ip: string, input: SignInInput): Promise<Session> {
  if (await isSignInLocked(deps.db, ip, deps.clock.getWallNow()))
    throw new TooManyAttempts(TEXTS.locked);
  const user = await findUserByEmail(deps.db, normalizeEmail(input.email));
  const matches = Boolean(
    user?.password_hash && (await verifyPassword(input.password, user.password_hash))
  );
  if (!user || !matches) return failSignIn(deps, ip);
  if (user.status !== UserStatus.Active) throw new Forbidden(TEXTS.blocked, RuleId.BkgStaff001);
  const signedIn = await updateUser(deps.db, user.id, { last_sign_in_at: deps.clock.getWallNow() });
  return openSession(deps, deps.db, signedIn);
}

/** A new pair of tokens for a valid refresh token, used once (DEF-SEC-03). */
export async function refreshSession(deps: Deps, refreshToken: string): Promise<Session> {
  return runTransaction(deps.db, async trx => {
    const session = await takeSession(trx, hashSecret(refreshToken), deps.clock.getWallNow());
    const user = session && (await findUserById(trx, session.userId));
    if (!user || user.status !== UserStatus.Active) throw new Unauthorized(TEXTS.sessionEnded);
    return openSession(deps, trx, user);
  });
}

export async function signOut(deps: Deps, principal: Principal): Promise<void> {
  await closeSession(deps.db, principal.sessionId, deps.clock.getWallNow());
}

/** A reset code goes to an active account's address; the answer never says whether there is one. */
export async function sendPasswordResetCode(deps: Deps, email: string): Promise<void> {
  const user = await findUserByEmail(deps.db, normalizeEmail(email));
  if (user?.status !== UserStatus.Active) return;
  await sendCode(deps, deps.db, { user, purpose: CodePurpose.Reset });
}

export async function resetPassword(deps: Deps, input: PasswordResetInput): Promise<void> {
  checkPasswordsMatch(input.password, input.confirmPassword);
  const passwordHash = await hashPassword(input.password);
  await runTransaction(deps.db, async trx => {
    const account = await findUserByEmail(trx, normalizeEmail(input.email));
    const active = account?.status === UserStatus.Active ? account : undefined;
    const { user } = await useCode(deps, trx, {
      user: active,
      purpose: CodePurpose.Reset,
      code: input.code,
    });
    await updateUser(trx, user.id, { password_hash: passwordHash });
    await closeUserSessions(trx, [user.id], deps.clock.getWallNow());
  });
}

/** An invited member of staff sets their name and password with the code (BKG-STAFF-001). */
export async function acceptInvitation(deps: Deps, input: InvitationInput): Promise<Session> {
  checkPasswordsMatch(input.password, input.confirmPassword);
  const passwordHash = await hashPassword(input.password);
  return runTransaction(deps.db, async trx => {
    const account = await findUserByEmail(trx, normalizeEmail(input.email));
    const invited = account?.status === UserStatus.Invited ? account : undefined;
    const { user } = await useCode(deps, trx, {
      user: invited,
      purpose: CodePurpose.Invitation,
      code: input.code,
    });
    const active = await updateUser(trx, user.id, {
      first_name: input.firstName,
      last_name: input.lastName,
      password_hash: passwordHash,
      status: UserStatus.Active,
      email_confirmed: true,
      last_sign_in_at: deps.clock.getWallNow(),
    });
    return openSession(deps, trx, active);
  });
}

/** A new invitation code for an invited account; the answer never says whether there is one. */
export async function sendInvitationAgain(deps: Deps, email: string): Promise<void> {
  const user = await findUserByEmail(deps.db, normalizeEmail(email));
  if (user?.status !== UserStatus.Invited) return;
  await sendCode(deps, deps.db, { user, purpose: CodePurpose.Invitation });
}

async function readUser(deps: Deps, principal: Principal): Promise<UserRow> {
  const user = await findUserById(deps.db, principal.id);
  if (!user) throw new Unauthorized();
  return user;
}

export async function readMe(deps: Deps, principal: Principal): Promise<Me> {
  return buildMe(deps, await readUser(deps, principal));
}

async function changeMe(
  deps: Deps,
  principal: Principal,
  changes: Updateable<UsersTable>
): Promise<Me> {
  return buildMe(deps, await updateUser(deps.db, principal.id, changes));
}

/** The name and the phone in one save (DEF-ACC-12). */
export async function updateProfile(
  deps: Deps,
  principal: Principal,
  input: ProfileInput
): Promise<Me> {
  return changeMe(deps, principal, {
    first_name: input.firstName,
    last_name: input.lastName,
    phone: input.phone,
  });
}

/** A new photo replaces the previous one (DEF-ACC-11). */
export async function changePhoto(deps: Deps, principal: Principal, data: unknown): Promise<Me> {
  const photo = await savePhoto(deps, { ownerId: principal.id, data, field: 'photo' });
  return changeMe(deps, principal, { photo_key: photo.key });
}

/** The current password, then the new one and its confirmation (DEF-ACC-05). */
export async function changePassword(
  deps: Deps,
  principal: Principal,
  input: PasswordChangeInput
): Promise<void> {
  checkPasswordsMatch(input.password, input.confirmPassword);
  const user = await readUser(deps, principal);
  const current = Boolean(
    user.password_hash && (await verifyPassword(input.currentPassword, user.password_hash))
  );
  if (!current) throw new FieldViolation('currentPassword', TEXTS.wrongCurrent);
  await updateUser(deps.db, user.id, { password_hash: await hashPassword(input.password) });
}

export async function sendEmailConfirmation(deps: Deps, principal: Principal): Promise<void> {
  const user = await readUser(deps, principal);
  if (user.email_confirmed) return;
  await sendCode(deps, deps.db, { user, purpose: CodePurpose.ConfirmEmail });
}

export async function confirmEmail(deps: Deps, principal: Principal, code: string): Promise<Me> {
  const user = await readUser(deps, principal);
  await useCode(deps, deps.db, { user, purpose: CodePurpose.ConfirmEmail, code });
  return changeMe(deps, principal, { email_confirmed: true });
}

/** A code goes to the new address; the e-mail changes only once it is confirmed (DEF-ACC-09). */
export async function startEmailChange(
  deps: Deps,
  principal: Principal,
  email: string
): Promise<void> {
  const address = normalizeEmail(email);
  if (await findUserByEmail(deps.db, address)) throw new Conflict(TEXTS.emailTaken);
  const user = await readUser(deps, principal);
  await sendCode(deps, deps.db, { user, purpose: CodePurpose.ChangeEmail, to: address });
}

export async function confirmEmailChange(
  deps: Deps,
  principal: Principal,
  code: string
): Promise<Me> {
  return runTransaction(deps.db, async trx => {
    const account = await findUserById(trx, principal.id);
    const { user, newEmail } = await useCode(deps, trx, {
      user: account,
      purpose: CodePurpose.ChangeEmail,
      code,
    });
    if (!newEmail) throw new FieldViolation('code', TEXTS.wrongCode);
    if (await findUserByEmail(trx, newEmail)) throw new Conflict(TEXTS.emailTaken);
    return buildMe(
      deps,
      await updateUser(trx, user.id, { email: newEmail, email_confirmed: true })
    );
  });
}

/** The active customer the front desk books for (BKG-DESK-001); 422 at the field when there is none. */
export async function findCustomerForBooking(
  deps: Deps,
  email: string,
  field: string
): Promise<{ id: string; firstName: string | null; lastName: string | null }> {
  const user = await findActiveCustomer(deps.db, normalizeEmail(email));
  if (!user) throw new FieldViolation(field, 'There is no customer with this e-mail.');
  return { id: user.id, firstName: user.first_name, lastName: user.last_name };
}

/** Saves the phone a customer gave while booking (decision sheet: asked when they book). */
export async function savePhone(deps: Deps, userId: string, phone: string): Promise<void> {
  await updateUser(deps.db, userId, { phone });
}

/** The customer's phone, or null when their account has none. */
export async function readPhone(deps: Deps, userId: string): Promise<string | null> {
  const user = await findUserById(deps.db, userId);
  return user?.phone ?? null;
}

/** Forgets every sign-in failure and lock (test support). */
export async function clearSignInLockouts(deps: Deps): Promise<void> {
  await deleteSignInFailures(deps.db);
}

/** The hotels a member of staff works at (BKG-DESK-001, BKG-STAFF-001). */
export async function listStaffHotelIds(deps: Deps, userId: string): Promise<string[]> {
  const hotels = await listUserHotels(deps.db, userId);
  return hotels.map(hotel => hotel.id);
}

/**
 * A new member of staff: an `INVITED` account (a receptionist assigned to their hotel) and an e-mail
 * with the code that sets the password (BKG-STAFF-001, DEF-ACC-07).
 */
export async function createInvitedStaff(
  deps: Deps,
  invitation: { email: string; role: Role; hotelId: string | null }
): Promise<string> {
  const email = normalizeEmail(invitation.email);
  if (await findUserByEmail(deps.db, email))
    throw new Conflict(TEXTS.emailTaken, RuleId.BkgStaff001);
  return runTransaction(deps.db, async trx => {
    const user = await insertUser(trx, {
      email,
      password_hash: null,
      role: invitation.role,
      status: UserStatus.Invited,
    });
    if (invitation.hotelId) await addHotelAssignment(trx, user.id, invitation.hotelId);
    await sendCode(deps, trx, { user, purpose: CodePurpose.Invitation });
    return user.id;
  });
}

/** Ends every session of the accounts, in the caller's transaction (BKG-STAFF-001). */
export async function endSessions(
  deps: Deps,
  db: Executor,
  userIds: readonly string[]
): Promise<void> {
  await closeUserSessions(db, userIds, deps.clock.getWallNow());
}
