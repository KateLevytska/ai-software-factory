// One use case, one transaction; the named constraints of the schema translated into the domain
// errors of the rules they guard (BE-DATA-03, BE-DATA-04, BE-ERR-04).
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

const CONSTRAINTS: Readonly<Record<string, { rule?: RuleId; message: string }>> = {
  ex_bookings_room_stay: {
    rule: RuleId.BkgInv001,
    message: 'The room is already booked for these dates.',
  },
  uq_reviews_booking: { rule: RuleId.BkgRev001, message: 'This stay already has a review.' },
  uq_users_email: { message: 'This e-mail belongs to another account.' },
};

/** The PostgreSQL error's code and constraint, when it is one. */
function readDatabaseError(error: unknown): { code?: string; constraint?: string } {
  return typeof error === 'object' && error !== null ? error : {};
}

const isRetryable = (error: unknown): boolean =>
  Object.values<string>(RetryableCode).includes(readDatabaseError(error).code ?? '');

/** A known constraint's violation as the domain error of its rule; anything else unchanged. */
function translateConstraint(error: unknown): unknown {
  const { code, constraint } = readDatabaseError(error);
  const known = constraint ? CONSTRAINTS[constraint] : undefined;
  if (!known) return isRetryable(error) ? new Conflict(CONCURRENT_CHANGE) : error;
  if (!Object.values<string>(ConstraintViolation).includes(code ?? '')) return error;
  return code === String(ConstraintViolation.Check)
    ? new RuleViolation(known.message, known.rule)
    : new Conflict(known.message, known.rule);
}

/** Runs the use case in one transaction, again after a deadlock; after the last attempt a 409. */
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
