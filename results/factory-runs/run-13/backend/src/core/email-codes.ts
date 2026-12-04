// The one kind of code for every purpose (DEF-ACC-07; architecture: Codes): `confirmationCodeDigits`
// digits, kept hashed, valid 15 minutes of the product's clock, once, and for as many wrong tries as
// a sign-in may fail. One row per user and purpose: a new code replaces the row, so the earlier one
// stops being valid. Registration, reset, change of e-mail and invitations all use these two steps.
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { Deps } from './deps.ts';
import type { EmailCodePurpose } from './db-schema.ts';
import type { Executor } from './db.ts';
import { RuleViolation } from './errors.ts';
import { PRODUCT_CONFIG } from './product.config.ts';

const CODE_DIGITS = PRODUCT_CONFIG.accounts.confirmationCodeDigits;
const TRIES_LIMIT = PRODUCT_CONFIG.security.lockout.failedSignIns;
const MS_PER_MINUTE = 60_000;
/** How long a code is valid after it was sent (the contract's EmailCode). */
export const CODE_MINUTES = 15;
const CODE_LIFETIME_MS = CODE_MINUTES * MS_PER_MINUTE;

const WRONG_CODE = 'The code is wrong, used, replaced or expired. Ask for a new one.';

/** 422 at the field `code`: a wrong, used, replaced, expired or too often tried code are one answer. */
export const buildWrongCodeViolation = (): RuleViolation =>
  new RuleViolation(WRONG_CODE, undefined, [{ field: 'code', message: WRONG_CODE }]);

/** The code as it is stored: bound to its user and purpose, so a copied hash opens nothing else. */
function hashCode(secret: string, subject: string, code: string): string {
  return createHmac('sha256', secret).update(`${subject}:${code}`).digest('hex');
}

const isSameHash = (stored: string, computed: string): boolean =>
  stored.length === computed.length &&
  timingSafeEqual(Buffer.from(stored, 'hex'), Buffer.from(computed, 'hex'));

const DECIMAL_BASE = 10;
const createCode = (): string =>
  String(randomInt(DECIMAL_BASE ** CODE_DIGITS)).padStart(CODE_DIGITS, '0');

/** Who a code is for and what it is for. */
interface CodeSubject {
  readonly userId: string;
  readonly purpose: EmailCodePurpose;
}

const toSubjectKey = (subject: CodeSubject): string => `${subject.userId}:${subject.purpose}`;

/**
 * Makes a new code for the subject, replacing the earlier one in one statement (two requests at
 * once leave one row, the later one's), and returns it to be sent: it is never stored in plain text.
 */
export async function issueEmailCode(
  db: Executor,
  deps: Deps,
  subject: CodeSubject & { readonly email: string }
): Promise<string> {
  const code = createCode();
  const values = {
    email: subject.email,
    code_hash: hashCode(deps.config.tokenSecret, toSubjectKey(subject), code),
    sent_at: deps.clock.now(),
    failed_tries: 0,
    used_at: null,
  };
  await db
    .insertInto('email_codes')
    .values({ user_id: subject.userId, purpose: subject.purpose, ...values })
    .onConflict(conflict => conflict.constraint('uq_email_codes_user_purpose').doUpdateSet(values))
    .execute();
  return code;
}

/**
 * Whether the code is the subject's valid one, and uses it up when it is. The row is locked
 * `FOR UPDATE`, so of requests at once each sees the tries and the use of the one before: a code is
 * used once and no more wrong tries are counted than the limit. A wrong try is counted, so the
 * caller commits this transaction and only then answers 422; throwing inside it would undo the count.
 */
export async function useEmailCode(
  db: Executor,
  deps: Deps,
  attempt: CodeSubject & { readonly code: string }
): Promise<boolean> {
  const now = deps.clock.now();
  const row = await db
    .selectFrom('email_codes')
    .selectAll()
    .where('user_id', '=', attempt.userId)
    .where('purpose', '=', attempt.purpose)
    .forUpdate()
    .executeTakeFirst();
  const isOpen =
    row &&
    !row.used_at &&
    row.failed_tries < TRIES_LIMIT &&
    now.getTime() - row.sent_at.getTime() <= CODE_LIFETIME_MS;
  if (!isOpen) return false;
  const isRight = isSameHash(
    row.code_hash,
    hashCode(deps.config.tokenSecret, toSubjectKey(attempt), attempt.code)
  );
  await db
    .updateTable('email_codes')
    .set(isRight ? { used_at: now } : { failed_tries: row.failed_tries + 1 })
    .where('id', '=', row.id)
    .execute();
  return isRight;
}
