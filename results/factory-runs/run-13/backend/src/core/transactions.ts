// One use case, one transaction (BE-DATA-03), and what the database's refusals become (BE-ERR-04):
// a named constraint is the domain error of the rule it guards, a deadlock is run again.
import type { Kysely, Transaction } from 'kysely';
import type { Database } from './db-schema.ts';
import { Conflict, RuleViolation } from './errors.ts';
import { RuleId } from './rule-id.ts';

/** PostgreSQL's codes of the violations a named constraint raises. */
enum ConstraintViolation {
  Exclusion = '23P01',
  Unique = '23505',
  Check = '23514',
}

/** PostgreSQL aborts one of two transactions that wait for each other; running it again is safe. */
enum RetryableCode {
  Deadlock = '40P01',
  SerializationFailure = '40001',
}

const MAX_ATTEMPTS = 3;
const CONCURRENT_CHANGE = 'Someone changed this at the same moment. Try again.';

const EMAIL_TAKEN = 'This e-mail is already registered.';

/** 409 at the field `email`: the e-mail has an account (what `uq_users_email` refuses, also checked early). */
export const buildEmailTakenConflict = (): Conflict =>
  new Conflict(EMAIL_TAKEN, RuleId.BkgStaff001, [{ field: 'email', message: EMAIL_TAKEN }]);

/** The constraints the API translates: the rule each guards and what the user is told. */
const CONSTRAINTS: Readonly<Record<string, { rule: RuleId; message: string; field?: string }>> = {
  ex_bookings_room_stay: {
    rule: RuleId.BkgInv001,
    message: 'The room is already booked for these dates.',
  },
  uq_reviews_booking: {
    rule: RuleId.BkgRev001,
    message: 'This booking has a review already.',
  },
  uq_users_email: { rule: RuleId.BkgStaff001, message: EMAIL_TAKEN, field: 'email' },
};

const isRetryable = (error: unknown): boolean =>
  Object.values<string>(RetryableCode).includes((error as { code?: string }).code ?? '');

/** The domain error of a refused write; anything unknown is returned as it is (a bug, a 500). */
function translateConstraint(error: unknown): unknown {
  const refusal = error as { code?: string; constraint?: string };
  const known = refusal.constraint ? CONSTRAINTS[refusal.constraint] : undefined;
  if (!known) return isRetryable(error) ? new Conflict(CONCURRENT_CHANGE) : error;
  if (!Object.values<string>(ConstraintViolation).includes(refusal.code ?? '')) return error;
  const errors = known.field ? [{ field: known.field, message: known.message }] : [];
  return refusal.code === String(ConstraintViolation.Check)
    ? new RuleViolation(known.message, known.rule, errors)
    : new Conflict(known.message, known.rule, errors);
}

/** Runs the work in a transaction: all of it or none, again after a deadlock, refusals translated. */
export async function runTransaction<Result>(
  db: Kysely<Database>,
  work: (trx: Transaction<Database>) => Promise<Result>,
  attempt = 1
): Promise<Result> {
  try {
    return await db.transaction().execute(work);
  } catch (error) {
    if (!isRetryable(error) || attempt >= MAX_ATTEMPTS) throw translateConstraint(error);
    return runTransaction(db, work, attempt + 1);
  }
}
