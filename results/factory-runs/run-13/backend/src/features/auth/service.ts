// UC-4: registration with an e-mail code. UC-5: sign in, refresh and sign out. Sessions, the lockout and the tokens' times run on the real
// clock (`deps.clock.realNow()`), everything else on the product's.
import { createHash, randomBytes } from 'node:crypto';
import { endSessionsOfUser, setPasswordHash } from '../../core/credentials.ts';
import { EmailCodePurpose, EmailKind, UserStatus } from '../../core/db-schema.ts';
import type { Executor } from '../../core/db.ts';
import type { Deps } from '../../core/deps.ts';
import {
  buildWrongCodeViolation,
  CODE_MINUTES,
  issueEmailCode,
  useEmailCode,
} from '../../core/email-codes.ts';
import { Forbidden, TooManyRequests, Unauthorized } from '../../core/errors.ts';
import { buildInvitationMail } from '../../core/invitation-mail.ts';
import type { Mail } from '../../core/mailer.ts';
import { hashPassword, verifyPassword } from '../../core/passwords.ts';
import { PRODUCT_CONFIG } from '../../core/product.config.ts';
import { issueToken, type Principal } from '../../core/security.ts';
import type { Session } from '../../core/session-schema.ts';
import { runTransaction } from '../../core/transactions.ts';
import type {
  Credentials,
  EmailCode,
  InvitationAcceptance,
  EmailRequest,
  PasswordReset,
  RefreshRequest,
  Registration,
  RegistrationResult,
} from './schemas.ts';
import {
  setInvitedMemberActive,
  deleteSignInFailuresBefore,
  endSession,
  findAccountWithPassword,
  findInvitedMember,
  findUnconfirmedCustomer,
  findUserByEmail,
  findUserById,
  insertCustomer,
  insertSession,
  insertSignInFailure,
  listSignInFailures,
  lockSignInAddress,
  replaceRefreshToken,
  setEmailConfirmed,
  setLastSignIn,
  type UserRow,
} from './repository.ts';

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = SECONDS_PER_MINUTE * MS_PER_SECOND;
const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;
const REFRESH_TOKEN_BYTES = 32;

/** DEF-SEC-01: this many failed sign-ins within the window lock the address for as long as the window. */
const { failedSignIns: FAILURE_LIMIT, minutes: LOCK_MINUTES } = PRODUCT_CONFIG.security.lockout;
const WINDOW_MS = LOCK_MINUTES * MS_PER_MINUTE;
/** A lock set at the edge of the window outlives it by a window: the failures of two windows decide it. */
const HISTORY_SPANS = 2;

const computeWindowStart = (now: Date, windows: number): Date =>
  new Date(now.getTime() - windows * WINDOW_MS);

const UNCONFIRMED_EMAIL = 'Confirm your e-mail first: the code was sent to it.';
const LOCKED_OUT = 'Too many failed sign-ins from this address. Try again later.';
const buildWrongCredentialsMessage = (attemptsLeft: number): string =>
  `Wrong e-mail or password. Attempts left: ${attemptsLeft}.`;

/** Compared when the e-mail is unknown, so an unknown e-mail takes as long as a wrong password. */
const DUMMY_HASH = hashPassword(randomBytes(REFRESH_TOKEN_BYTES).toString('hex'));

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
const createRefreshToken = (): string => randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
const addDays = (from: Date, days: number): Date => new Date(from.getTime() + days * MS_PER_DAY);

/**
 * The end of the lock the failures put on an address, or null (DEF-SEC-01): it starts at the failed
 * sign-in that reached the limit within its own window and lasts the window from it. `failures` is
 * oldest first and holds at least every failure of the two windows before `now`.
 */
function findLockEnd(failures: readonly Date[], now: Date): Date | null {
  const times = failures.map(failure => failure.getTime());
  const hasReachedLimit = (time: number, index: number): boolean =>
    times.slice(0, index + 1).filter(earlier => earlier > time - WINDOW_MS).length >= FAILURE_LIMIT;
  const starts = times.filter(
    (time, index) => time > now.getTime() - WINDOW_MS && hasReachedLimit(time, index)
  );
  return starts.length ? new Date(Math.max(...starts) + WINDOW_MS) : null;
}

/** 429 while the address is locked; the right password does not open it. */
async function checkSignInLock(deps: Deps, db: Executor, ip: string): Promise<void> {
  const now = deps.clock.realNow();
  const failures = await listSignInFailures(db, ip, computeWindowStart(now, HISTORY_SPANS));
  const lockEnd = findLockEnd(failures, now);
  if (lockEnd)
    throw new TooManyRequests(
      LOCKED_OUT,
      Math.ceil((lockEnd.getTime() - now.getTime()) / MS_PER_SECOND)
    );
}

/** Whether the password belongs to the account; an unknown account is compared with a dummy all the same. */
async function hasMatchingCredentials(
  user: UserRow | undefined,
  password: string
): Promise<boolean> {
  const stored = user?.password_hash ?? (await DUMMY_HASH);
  const matches = await verifyPassword(password, stored);
  return matches && user?.password_hash != null;
}

/**
 * Counts a failed sign-in against the address and returns the attempts it has left. The requests of
 * one address take turns here, so however many arrive at once only the first ones are counted and
 * the rest meet the lock: the limit holds under concurrency (DEF-SEC-01). A lock another request
 * has just set answers 429 and counts nothing.
 */
async function recordFailedSignIn(deps: Deps, ip: string): Promise<number> {
  return runTransaction(deps.db, async trx => {
    await lockSignInAddress(trx, ip);
    await checkSignInLock(deps, trx, ip);
    const now = deps.clock.realNow();
    await insertSignInFailure(trx, ip, now);
    await deleteSignInFailuresBefore(trx, ip, computeWindowStart(now, HISTORY_SPANS));
    const inWindow = await listSignInFailures(trx, ip, computeWindowStart(now, 1));
    return Math.max(0, FAILURE_LIMIT - inWindow.length);
  });
}

/** What a session of an account is answered with: the tokens and who signed in. */
interface IssuedSession {
  readonly sessionId: string;
  readonly refreshToken: string;
  readonly now: Date;
}

function buildSession(deps: Deps, user: UserRow, issued: IssuedSession): Session {
  const expiresAt = new Date(issued.now.getTime() + deps.config.accessTokenSeconds * MS_PER_SECOND);
  return {
    accessToken: issueToken(deps.config.tokenSecret, {
      sessionId: issued.sessionId,
      expiresAt: Math.floor(expiresAt.getTime() / MS_PER_SECOND),
    }),
    refreshToken: issued.refreshToken,
    expiresAt: expiresAt.toISOString(),
    user: {
      id: user.id,
      role: user.role,
      firstName: user.first_name ?? '',
      lastName: user.last_name ?? '',
      email: user.email,
    },
  };
}

/** Starts a session of an account and answers with its tokens; the caller owns the transaction. */
export async function openSession(db: Executor, deps: Deps, user: UserRow): Promise<Session> {
  const now = deps.clock.realNow();
  const refreshToken = createRefreshToken();
  const sessionId = await insertSession(db, {
    userId: user.id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: addDays(now, deps.config.sessionDays),
  });
  return buildSession(deps, user, { sessionId, refreshToken, now });
}

/**
 * Wrong credentials, and a blocked, archived or invited account, are one answer with the attempts
 * left (DEF-SEC-02); the right credentials of an unconfirmed e-mail are the one 403.
 */
export async function signIn(deps: Deps, ip: string, credentials: Credentials): Promise<Session> {
  await checkSignInLock(deps, deps.db, ip);
  const user = await findUserByEmail(deps.db, credentials.email);
  const matches = await hasMatchingCredentials(user, credentials.password);
  if (!user || !matches || user.status !== UserStatus.Active) {
    const attemptsLeft = await recordFailedSignIn(deps, ip);
    throw new Unauthorized(buildWrongCredentialsMessage(attemptsLeft), {
      'X-Sign-In-Attempts-Left': String(attemptsLeft),
    });
  }
  return runTransaction(deps.db, async trx => {
    // Failures may have reached the limit while the password was being checked: the right password
    // gets no session, and no 403 that would confirm it, from a locked address (DEF-SEC-01).
    await lockSignInAddress(trx, ip);
    await checkSignInLock(deps, trx, ip);
    if (!user.email_confirmed_at) throw new Forbidden(UNCONFIRMED_EMAIL);
    await setLastSignIn(trx, user.id, deps.clock.realNow());
    return openSession(trx, deps, user);
  });
}

/** New tokens of the same session; the token that was presented is used up. */
export async function refreshSession(deps: Deps, request: RefreshRequest): Promise<Session> {
  const now = deps.clock.realNow();
  const refreshToken = createRefreshToken();
  const rotated = await replaceRefreshToken(deps.db, {
    presentedHash: hashToken(request.refreshToken),
    newHash: hashToken(refreshToken),
    now,
    expiresAt: addDays(now, deps.config.sessionDays),
  });
  const user = rotated && (await findUserById(deps.db, rotated.userId));
  if (!rotated || !user) throw new Unauthorized();
  return buildSession(deps, user, { sessionId: rotated.sessionId, refreshToken, now });
}

/** Ends the session of the access token: its tokens are 401 from the next request. */
export function signOut(deps: Deps, principal: Principal): Promise<void> {
  return endSession(deps.db, principal.sessionId, deps.clock.realNow());
}

/** The e-mail that carries a registration's code; the code is also kept apart for tests to read. */
const buildRegistrationMail = (to: string, code: string): Mail => ({
  to,
  kind: EmailKind.RegistrationCode,
  subject: 'Confirm your e-mail',
  text: `Your confirmation code is ${code}. It is valid for ${CODE_MINUTES} minutes.`,
  code,
});

/**
 * UC-4: an ACTIVE customer whose e-mail is not confirmed, and the code that confirms it. One account
 * per e-mail is the database's (`uq_users_email`, a 409 at `email`): two registrations at once leave
 * one. The e-mail is sent after the commit, so a failed mailer undoes nothing: a new code can be asked for.
 */
export async function register(deps: Deps, input: Registration): Promise<RegistrationResult> {
  const passwordHash = await hashPassword(input.password);
  const code = await runTransaction(deps.db, async trx => {
    const user = await insertCustomer(trx, {
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
    });
    return issueEmailCode(trx, deps, {
      userId: user.id,
      purpose: EmailCodePurpose.Registration,
      email: user.email,
    });
  });
  await deps.mailer.send(buildRegistrationMail(input.email, code));
  return { email: input.email };
}

/** A new code replaces the earlier; the same silence whether the e-mail has an unconfirmed account or not. */
export async function sendNewRegistrationCode(deps: Deps, request: EmailRequest): Promise<void> {
  const code = await runTransaction(deps.db, async trx => {
    const user = await findUnconfirmedCustomer(trx, request.email);
    return (
      user &&
      issueEmailCode(trx, deps, {
        userId: user.id,
        purpose: EmailCodePurpose.Registration,
        email: user.email,
      })
    );
  });
  if (code) await deps.mailer.send(buildRegistrationMail(request.email, code));
}

/**
 * The right code confirms the e-mail and signs the customer in. A wrong try is stored, so the
 * transaction commits it and the 422 is thrown after; an unknown e-mail is answered like a wrong code.
 */
export async function confirmRegistration(deps: Deps, request: EmailCode): Promise<Session> {
  const session = await runTransaction(deps.db, async trx => {
    const user = await findUnconfirmedCustomer(trx, request.email);
    const isAccepted =
      user &&
      (await useEmailCode(trx, deps, {
        userId: user.id,
        purpose: EmailCodePurpose.Registration,
        code: request.code,
      }));
    if (!user || !isAccepted) return null;
    await setEmailConfirmed(trx, user.id, deps.clock.now());
    await setLastSignIn(trx, user.id, deps.clock.realNow());
    return openSession(trx, deps, user);
  });
  if (!session) throw buildWrongCodeViolation();
  return session;
}

const buildResetMail = (to: string, code: string): Mail => ({
  to,
  kind: EmailKind.ResetCode,
  subject: 'Reset your password',
  text: `Your password reset code is ${code}. It is valid for ${CODE_MINUTES} minutes.`,
  code,
});

/** UC-6: a code to the account's e-mail, replacing the earlier; the same silence for an unknown e-mail. */
export async function sendPasswordResetCode(deps: Deps, request: EmailRequest): Promise<void> {
  const code = await runTransaction(deps.db, async trx => {
    const user = await findAccountWithPassword(trx, request.email);
    return (
      user &&
      issueEmailCode(trx, deps, {
        userId: user.id,
        purpose: EmailCodePurpose.Reset,
        email: user.email,
      })
    );
  });
  if (code) await deps.mailer.send(buildResetMail(request.email, code));
}

/**
 * UC-6: the right code sets the password and ends every session made before; the status stays, so a
 * blocked account still cannot sign in. The code is used once (its row is locked); a wrong try is
 * committed before the 422, an unknown e-mail is answered like a wrong code.
 */
export async function resetPassword(deps: Deps, request: PasswordReset): Promise<void> {
  const passwordHash = await hashPassword(request.password);
  const isReset = await runTransaction(deps.db, async trx => {
    const user = await findAccountWithPassword(trx, request.email);
    const isAccepted =
      user &&
      (await useEmailCode(trx, deps, {
        userId: user.id,
        purpose: EmailCodePurpose.Reset,
        code: request.code,
      }));
    if (!user || !isAccepted) return false;
    await setPasswordHash(trx, user.id, passwordHash);
    await endSessionsOfUser(trx, { userId: user.id, at: deps.clock.realNow() });
    return true;
  });
  if (!isReset) throw buildWrongCodeViolation();
}

/** UC-21: a new code replaces the earlier; the same silence whether the e-mail has an invited account or not. */
export async function sendNewInvitationCode(deps: Deps, request: EmailRequest): Promise<void> {
  const code = await runTransaction(deps.db, async trx => {
    const user = await findInvitedMember(trx, request.email);
    return (
      user &&
      issueEmailCode(trx, deps, {
        userId: user.id,
        purpose: EmailCodePurpose.Invitation,
        email: user.email,
      })
    );
  });
  if (code) await deps.mailer.send(buildInvitationMail(request.email, code));
}

/**
 * UC-21: the right code makes the invited account ACTIVE with the name and password the person sets
 * and signs them in. The code row is locked, so a code is used once; a wrong try is committed before
 * the 422, and an unknown e-mail or an account that is not INVITED is answered like a wrong code.
 */
export async function acceptInvitation(
  deps: Deps,
  request: InvitationAcceptance
): Promise<Session> {
  const passwordHash = await hashPassword(request.password);
  const session = await runTransaction(deps.db, async trx => {
    const invited = await findInvitedMember(trx, request.email);
    const isAccepted =
      invited &&
      (await useEmailCode(trx, deps, {
        userId: invited.id,
        purpose: EmailCodePurpose.Invitation,
        code: request.code,
      }));
    if (!invited || !isAccepted) return null;
    const user = await setInvitedMemberActive(trx, invited.id, {
      firstName: request.firstName,
      lastName: request.lastName,
      passwordHash,
      at: deps.clock.realNow(),
    });
    return user && openSession(trx, deps, user);
  });
  if (!session) throw buildWrongCodeViolation();
  return session;
}
