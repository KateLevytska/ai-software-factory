---
name: be-transactions-constraints
description: Shows how a use case keeps a domain invariant true under concurrent requests on the fastify-postgres stack - one transaction per use case, PostgreSQL constraints (exclusion, unique, check) and translation of their error codes into domain errors. Use when a backend task writes data guarded by a domain rule.
---

# Transactions and constraints

Rules: BE-DATA-03, BE-DATA-04, BE-ERR-04, BE-MIG-04, BE-TEST-03, BE-CQ-01, BE-CQ-18.

## One use case, one transaction

```ts
export async function book(deps: Deps, principal: Principal, input: BookingIn): Promise<Booking> {
  const room = await getRoom(deps, input.roomId); // NotFound
  checkPartySize(room, input.guests); // RuleViolation, rule BKG-INV-002
  checkStay(deps.clock, room.hotelZone, input.checkIn, input.checkOut); // RuleViolation, rule BKG-INV-003
  try {
    return await deps.db.transaction().execute(trx => insertBooking(trx, toRow(principal, room, input)));
  } catch (error) {
    throw translateConstraint(error);
  }
}
```

The service opens the transaction; repositories only receive the executor (BE-DATA-03).

## The database guards concurrency

A check in TypeScript is not enough: two requests can both pass it before either writes (BE-DATA-04). Express the invariant as a named constraint in a migration (BE-MIG-03):

```ts
await sql`CREATE EXTENSION IF NOT EXISTS btree_gist`.execute(db);
await sql`
  ALTER TABLE bookings ADD CONSTRAINT ex_bookings_room_stay
  EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
  WHERE (status IN ('REQUESTED', 'CONFIRMED', 'NEEDS_CALL', 'IN_PROGRESS'))
`.execute(db);
```

The half-open range `'[)'` makes touching stays legal (check-out day = next check-in day). Only the active states hold a period (BKG-LC-001): a rejected, cancelled or completed booking frees it — list the active ones, never "all but cancelled". A change of a booking updates its own row, so the constraint never compares it with itself (BKG-LC-002).

## Translate violations

```ts
const CONSTRAINTS: Record<string, { rule: RuleId; message: string }> = {
  ex_bookings_room_stay: { rule: RuleId.BkgInv001, message: 'The room is already booked for these dates.' },
};

/** PostgreSQL's codes of the violations a named constraint raises (BE-ERR-04). */
enum ConstraintViolation {
  Exclusion = '23P01',
  Unique = '23505',
  Check = '23514',
}
const CONCURRENT_CHANGE = 'Someone changed this at the same moment. Try again.';

export function translateConstraint(error: unknown): unknown {
  const pg = error as { code?: string; constraint?: string };
  const known = pg.constraint ? CONSTRAINTS[pg.constraint] : undefined;
  if (!known) return isRetryable(error) ? new Conflict(CONCURRENT_CHANGE) : error;
  if (!Object.values<string>(ConstraintViolation).includes(pg.code ?? '')) return error;
  return pg.code === String(ConstraintViolation.Check)
    ? new RuleViolation(known.message, known.rule)
    : new Conflict(known.message, known.rule);
}
```

An unknown constraint is rethrown (it is a bug); a known exclusion or unique one becomes 409 and a known check 422, each with the rule id (BE-ERR-04). A deadlock or a serialization failure still there after the last attempt is a 409 that asks to try again — never a 500.

## Book one resource of a type

The domain skill says what must hold when the server chooses the resource; on this stack:

```ts
/** PostgreSQL aborts one of two transactions that wait for each other; running it again is safe. */
enum RetryableCode {
  Deadlock = '40P01',
  SerializationFailure = '40001',
}
const MAX_ATTEMPTS = 3;
const isRetryable = (error: unknown): boolean =>
  Object.values<string>(RetryableCode).includes((error as { code?: string }).code ?? '');

/** One use case, one transaction, run again after a deadlock; after the last attempt a 409 (BE-ERR-04: never a 500). */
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

/** Books the first free room of the type; a room the exclusion constraint refuses is skipped. */
async function insertIntoFreeRoom(trx: Transaction<Database>, input: BookingIn): Promise<BookingRow> {
  // The row a capacity change locks FOR UPDATE: the two serialise (BKG-INV-002).
  const type = await lockRoomTypeForShare(trx, input.hotelId, input.roomType);
  checkPartySize(type, input.guests);
  // No SKIP LOCKED: a room another transaction holds is busy, not taken.
  for (const room of await listCandidateRooms(trx, type.id, input)) {
    const booking = await tryInsertBooking(trx, toRow(room, input));
    if (booking) return booking;
  }
  throw new Conflict('No room of this type is free for these dates.', RuleId.BkgInv001);
}

/** One candidate inside the transaction: an overlap rolls back to the savepoint and returns null. */
async function tryInsertBooking(trx: Transaction<Database>, row: NewBooking): Promise<BookingRow | null> {
  await sql`SAVEPOINT candidate`.execute(trx);
  try {
    const booking = await insertBooking(trx, row);
    await sql`RELEASE SAVEPOINT candidate`.execute(trx);
    return booking;
  } catch (error) {
    if ((error as { code?: string }).code !== OVERLAP_CODE) throw error;
    await sql`ROLLBACK TO SAVEPOINT candidate`.execute(trx);
    return null;
  }
}
```

`OVERLAP_CODE` is the exclusion violation `23P01`, a member of the constraint codes the translation above reads. Without the savepoint the first refused candidate aborts the whole transaction. The data model of the product names which rows each write locks; follow it, and lock in the same order everywhere.

## A counter: one statement, no row to wait for

A count that limits requests — failed sign-ins per IP (DEF-SEC-01), codes sent per hour — is one upsert that adds and answers in one statement; the window starts again when it has passed:

```ts
const attempt = await trx
  .insertInto('login_attempts')
  .values({ ip, failures: 1, window_started_at: now })
  .onConflict(conflict =>
    conflict.column('ip').doUpdateSet({
      failures: sql`CASE WHEN login_attempts.window_started_at > ${windowStart} THEN login_attempts.failures + 1 ELSE 1 END`,
      window_started_at: sql`CASE WHEN login_attempts.window_started_at > ${windowStart} THEN login_attempts.window_started_at ELSE ${now} END`,
    })
  )
  .returning(['failures', 'window_started_at'])
  .executeTakeFirstOrThrow();
```

- Never `SELECT … FOR UPDATE` a row that may not exist yet, and never delete a row another request may be waiting on: the waiting request wakes to no row and answers 500.
- A success does not delete or reset the count: only its window ends it (DEF-SEC-01).
- The test sends the requests in parallel (`Promise.all`) and asserts the count and that none answers 500.

## Prove it

Write the race as a test: `Promise.all` of two requests for the same free stay, exactly one `201` and one `409` (BE-TEST-03). When the server chooses the room, race two requests for the last free room of the type: overlapping stays give one `201` and one `409`, touching stays two `201`. Race a capacity change against a booking: no booking ends above capacity.

## Events in the same transaction (outbox)

A change that others must learn of writes its event in its own transaction (BKG-EVT-001); a worker delivers it after the commit:

```ts
export async function confirm(deps: Deps, principal: Principal, bookingId: number): Promise<Booking> {
  return runTransaction(deps.db, async trx => {
    const booking = await setStatus(trx, bookingId, principal, BookingStatus.Confirmed); // NotFound, RuleViolation
    await insertEvent(trx, { type: BookingEventType.Confirmed, bookingId, actorId: principal.id, at: deps.clock.now() });
    return booking;
  });
}
```

- Never publish from the service after the transaction, and never inside it to anything but the database: a rollback must leave no event, a crash after the commit must lose none.
- The worker (`src/core/outbox.ts`, started by `server.ts`, never by tests) takes events with `processed_at IS NULL … ORDER BY id FOR UPDATE SKIP LOCKED LIMIT n`, runs the consumers and sets `processed_at` in the same transaction; a consumer that throws leaves the event for the next round. Only database writes belong to that transaction: an effect outside the database (sending an e-mail, writing a file) is never done inside it — the consumer records what must be sent in the transaction, and the sending happens after the commit, so a failed or slow mailer neither rolls back nor delays what the person sees in the product. Tests call the worker's `processNext(deps)` directly with the fixed clock (BE-TEST-06).
- A consumer is idempotent: what it writes has a unique key of the event (`uq_notifications_event_user`), so a retry adds nothing.
