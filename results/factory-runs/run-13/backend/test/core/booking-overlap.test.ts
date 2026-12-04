// BKG-INV-001: the database itself refuses two active bookings of one room with intersecting stays.
import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import {
  buildStay,
  findViolation,
  insertBooking,
  insertScene,
  openTestDb,
  PgCode,
  runAtOnce,
} from '../support/db.ts';

const OVERLAP = 'ex_bookings_room_stay';
const ACTIVE = [
  StoredBookingStatus.Requested,
  StoredBookingStatus.NeedsCall,
  StoredBookingStatus.Confirmed,
];
const RELEASED = [StoredBookingStatus.Rejected, StoredBookingStatus.Cancelled];

/** A booking in a state; a rejection comes with its reason. */
const buildState = (status: StoredBookingStatus) => ({
  status,
  rejection_reason: status === StoredBookingStatus.Rejected ? 'No room is ready.' : null,
});

describe('bookings of one room', () => {
  it('B-01 AC-2: a stay that overlaps an active booking is refused @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    await insertBooking(db, scene, { stay: buildStay('2027-03-10', '2027-03-13') });

    for (const stay of [
      buildStay('2027-03-12', '2027-03-14'), // starts inside
      buildStay('2027-03-08', '2027-03-11'), // ends inside
      buildStay('2027-03-11', '2027-03-12'), // lies inside
      buildStay('2027-03-09', '2027-03-15'), // covers it
      buildStay('2027-03-10', '2027-03-13'), // is the same
    ]) {
      const violation = await findViolation(insertBooking(db, scene, { stay }));

      expect(violation).toMatchObject({ code: PgCode.Exclusion, constraint: OVERLAP });
    }
  });

  it('B-01 AC-2: touching stays are both stored @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    await insertBooking(db, scene, { stay: buildStay('2027-03-10', '2027-03-13') });

    const after = await insertBooking(db, scene, { stay: buildStay('2027-03-13', '2027-03-15') });
    const before = await insertBooking(db, scene, { stay: buildStay('2027-03-08', '2027-03-10') });

    expect([after.stay, before.stay]).toEqual([
      buildStay('2027-03-13', '2027-03-15'),
      buildStay('2027-03-08', '2027-03-10'),
    ]);
  });

  it('B-01 AC-2: every active state holds the stay @BKG-INV-001', async () => {
    const db = openTestDb();
    for (const status of ACTIVE) {
      const scene = await insertScene(db);
      await insertBooking(db, scene, { stay: buildStay('2027-04-01', '2027-04-04'), status });

      const violation = await findViolation(
        insertBooking(db, scene, { stay: buildStay('2027-04-02', '2027-04-03') })
      );

      expect(violation.constraint, status).toBe(OVERLAP);
    }
  });

  it('B-01 AC-2: a rejected or cancelled booking frees the stay @BKG-INV-001', async () => {
    const db = openTestDb();
    for (const status of RELEASED) {
      const scene = await insertScene(db);
      await insertBooking(db, scene, {
        stay: buildStay('2027-04-01', '2027-04-04'),
        ...buildState(status),
      });

      const next = await insertBooking(db, scene, { stay: buildStay('2027-04-01', '2027-04-04') });

      expect(next.status, status).toBe(StoredBookingStatus.Requested);
    }
  });

  it('B-01 AC-2: a booking that leaves the active states frees its stay for the next one @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    const booking = await insertBooking(db, scene, { stay: buildStay('2027-04-01', '2027-04-04') });

    await db
      .updateTable('bookings')
      .set({ status: StoredBookingStatus.Cancelled })
      .where('id', '=', booking.id)
      .execute();

    const next = await insertBooking(db, scene, { stay: buildStay('2027-04-02', '2027-04-05') });
    expect(next.id).not.toBe(booking.id);
  });

  it('B-01 AC-2: a change of a booking never collides with its own stay @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    const booking = await insertBooking(db, scene, { stay: buildStay('2027-04-01', '2027-04-04') });

    const changed = await db
      .updateTable('bookings')
      .set({ stay: buildStay('2027-04-02', '2027-04-05') })
      .where('id', '=', booking.id)
      .returning('stay')
      .executeTakeFirstOrThrow();

    expect(changed.stay).toBe(buildStay('2027-04-02', '2027-04-05'));
  });

  it('B-01 AC-2: a change into the stay of another booking is refused @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    await insertBooking(db, scene, { stay: buildStay('2027-04-01', '2027-04-04') });
    const other = await insertBooking(db, scene, { stay: buildStay('2027-04-04', '2027-04-06') });

    const violation = await findViolation(
      db
        .updateTable('bookings')
        .set({ stay: buildStay('2027-04-03', '2027-04-05') })
        .where('id', '=', other.id)
        .execute()
    );

    expect(violation.constraint).toBe(OVERLAP);
  });

  it('B-01 AC-2: the same stay of two other rooms is stored @BKG-INV-001', async () => {
    const db = openTestDb();
    const first = await insertScene(db);
    const second = await insertScene(db);

    const bookings = [
      await insertBooking(db, first, { stay: buildStay('2027-05-01', '2027-05-03') }),
      await insertBooking(db, second, { stay: buildStay('2027-05-01', '2027-05-03') }),
    ];

    expect(bookings.map(booking => booking.room_id)).toEqual([first.room.id, second.room.id]);
  });

  it('B-01 AC-2: two concurrent requests for the same free stay store one @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const write = () => insertBooking(db, scene, { stay: buildStay('2027-06-01', '2027-06-04') });
    const { stored, refused } = await runAtOnce(db, [write, write]);

    // Each writer sees the other's uncommitted row and waits for it: the constraint refuses the later
    // one, or PostgreSQL aborts one of the two as a deadlock (the service runs that write again,
    // BE-ERR-04). Either way exactly one stay is stored and the other writer is refused.
    const stays = await db
      .selectFrom('bookings')
      .select('id')
      .where('room_id', '=', scene.room.id)
      .execute();
    expect(stays).toHaveLength(1);
    expect(stored).toBe(1);
    expect(refused).toHaveLength(1);
    expect([OVERLAP, PgCode.Deadlock]).toContain(refused[0]?.constraint ?? refused[0]?.code);
  });

  it('B-01 AC-2: an overlapping stay waits for a transaction that has not committed yet, and is refused when it commits @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    let release: () => void = () => undefined;
    const held = new Promise<void>(resolve => (release = resolve));
    let inserted: () => void = () => undefined;
    const insertedFirst = new Promise<void>(resolve => (inserted = resolve));
    const first = db.transaction().execute(async trx => {
      await insertBooking(trx, scene, { stay: buildStay('2027-06-10', '2027-06-13') });
      inserted();
      await held;
    });
    await insertedFirst;

    // The first transaction is still open: the second can neither be stored nor refused yet, it waits
    // for the lock on the row of the first, and gives up when it has waited as long as it is told to.
    const waiting = await findViolation(
      db.transaction().execute(async trx => {
        await sql`SET LOCAL lock_timeout = '200ms'`.execute(trx);
        await insertBooking(trx, scene, { stay: buildStay('2027-06-12', '2027-06-14') });
      })
    );
    release();
    await first;
    const refused = await findViolation(
      insertBooking(db, scene, { stay: buildStay('2027-06-12', '2027-06-14') })
    );

    expect([waiting.code, refused.constraint]).toEqual([PgCode.LockNotAvailable, OVERLAP]);
  });

  it('B-01 AC-2: two concurrent requests for touching stays store both @BKG-INV-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const { stored, refused } = await runAtOnce(db, [
      () => insertBooking(db, scene, { stay: buildStay('2027-07-01', '2027-07-03') }),
      () => insertBooking(db, scene, { stay: buildStay('2027-07-03', '2027-07-05') }),
    ]);

    expect({ stored, refused }).toEqual({ stored: 2, refused: [] });
  });
});
