// Each constraint of a booking refuses the row that breaks it (AC-3), and accepts the neighbouring row that does not.
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../src/core/db-schema.ts';
import {
  insertBooking,
  insertHotel,
  insertRoom,
  insertScene,
  openTestDb,
  PgCode,
  buildStay,
  findViolation,
} from '../support/db.ts';

const STAY = buildStay('2027-03-10', '2027-03-13');
const VISITOR_FIELDS = {
  visitor_first_name: 'Ivan',
  visitor_last_name: 'Petrenko',
  visitor_phone: '+380501234567',
};
const VISITOR = { owner_id: null, ...VISITOR_FIELDS };
/** A status the schema does not store: IN_PROGRESS and COMPLETED are derived (BKG-LC-001). */
const DERIVED_STATUS = 'IN_PROGRESS' as unknown as StoredBookingStatus;

describe('the stay of a booking', () => {
  it('B-01 AC-3: an empty stay is refused @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(
      insertBooking(db, scene, { stay: buildStay('2027-03-10', '2027-03-10') })
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_stay' });
  });

  it('B-01 AC-3: a stay that does not end is refused @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(insertBooking(db, scene, { stay: '[2027-03-10,)' }));

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_stay' });
  });

  it('B-01 AC-3: a stay that ends at the date infinity is refused, it would hold the room for ever @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(
      insertBooking(db, scene, { stay: '[2027-03-10,infinity)' })
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_stay' });
  });

  it('B-01 AC-3: a stay that starts at the date -infinity is refused @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(
      insertBooking(db, scene, { stay: '[-infinity,2027-03-10)' })
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_stay' });
  });

  it('B-01 AC-3: a stay that does not start is refused @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(insertBooking(db, scene, { stay: '(,2027-03-10)' }));

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_stay' });
  });

  it('B-01 AC-3: a check-out before the check-in is refused @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    await findViolation(insertBooking(db, scene, { stay: buildStay('2027-03-13', '2027-03-10') }));

    expect(await db.selectFrom('bookings').where('room_id', '=', scene.room.id).execute()).toEqual(
      []
    );
  });

  it('B-01 AC-3: a stay of one night is stored @BKG-INV-003', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const booking = await insertBooking(db, scene, { stay: buildStay('2027-03-10', '2027-03-11') });

    expect(booking.stay).toBe(buildStay('2027-03-10', '2027-03-11'));
  });
});

describe('the party and the capacity', () => {
  it('B-01 AC-3: a booking of no guests or fewer is refused @BKG-INV-002', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    for (const guests of [0, -1]) {
      const violation = await findViolation(insertBooking(db, scene, { stay: STAY, guests }));

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_guests' });
    }
  });

  it('B-01 AC-3: a room of no capacity is refused @BKG-INV-002', async () => {
    const db = openTestDb();
    const hotel = await insertHotel(db);

    for (const capacity of [0, -2]) {
      const violation = await findViolation(insertRoom(db, hotel.id, { capacity }));

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_rooms_capacity' });
    }
  });

  it('B-01 AC-3: a room without a capacity is refused, never read as no limit @BKG-INV-002', async () => {
    const db = openTestDb();
    const hotel = await insertHotel(db);

    const violation = await findViolation(
      insertRoom(db, hotel.id, { capacity: null as unknown as number })
    );

    expect(violation.code).toBe(PgCode.NotNull);
  });

  it('B-01 AC-3: a room of one guest and a booking of one guest are stored @BKG-INV-002', async () => {
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const room = await insertRoom(db, hotel.id, { capacity: 1 });
    const scene = { ...(await insertScene(db)), room };

    const booking = await insertBooking(db, scene, { stay: STAY, guests: 1 });

    expect([room.capacity, booking.guests]).toEqual([1, 1]);
  });
});

describe('the state of a booking', () => {
  it('B-01 AC-3: a state the schema does not store is refused @BKG-LC-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    for (const status of [DERIVED_STATUS, 'COMPLETED' as unknown as StoredBookingStatus]) {
      const violation = await findViolation(insertBooking(db, scene, { stay: STAY, status }));

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_status' });
    }
  });

  it('B-01 AC-3: a rejection without a reason is refused @BKG-LC-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    for (const rejection_reason of [null, '', '   ']) {
      const violation = await findViolation(
        insertBooking(db, scene, {
          stay: STAY,
          status: StoredBookingStatus.Rejected,
          rejection_reason,
        })
      );

      expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_rejection' });
    }
  });

  it('B-01 AC-3: a rejection with its reason is stored, and so is a booking that needs none @BKG-LC-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const rejected = await insertBooking(db, scene, {
      stay: STAY,
      status: StoredBookingStatus.Rejected,
      rejection_reason: 'No room is ready.',
    });
    const cancelled = await insertBooking(db, scene, {
      stay: STAY,
      status: StoredBookingStatus.Cancelled,
    });

    expect([rejected.rejection_reason, cancelled.rejection_reason]).toEqual([
      'No room is ready.',
      null,
    ]);
  });

  it('B-01 AC-3: a rejection that a change takes away its reason is refused @BKG-LC-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);
    const booking = await insertBooking(db, scene, { stay: STAY });

    const violation = await findViolation(
      db
        .updateTable('bookings')
        .set({ status: StoredBookingStatus.Rejected })
        .where('id', '=', booking.id)
        .execute()
    );

    expect(violation.constraint).toBe('ck_bookings_rejection');
  });
});

describe('whom a booking is for', () => {
  it('B-01 AC-3: a booking of both an owner and a visitor is refused @BKG-DESK-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(
      insertBooking(db, scene, { stay: STAY, ...VISITOR, owner_id: scene.customer.id })
    );

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_guest' });
  });

  it('B-01 AC-3: an owner with any one field of a visitor is refused @BKG-DESK-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    for (const [field, value] of Object.entries(VISITOR_FIELDS)) {
      const violation = await findViolation(
        insertBooking(db, scene, { stay: STAY, owner_id: scene.customer.id, [field]: value })
      );

      expect(violation.constraint, field).toBe('ck_bookings_guest');
    }
  });

  it('B-01 AC-3: a booking of neither an owner nor a visitor is refused @BKG-DESK-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const violation = await findViolation(insertBooking(db, scene, { stay: STAY, owner_id: null }));

    expect(violation).toMatchObject({ code: PgCode.Check, constraint: 'ck_bookings_guest' });
  });

  it('B-01 AC-3: a visitor without one of the name, the surname and the phone is refused @BKG-AUTH-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    for (const missing of ['visitor_first_name', 'visitor_last_name', 'visitor_phone']) {
      const violation = await findViolation(
        insertBooking(db, scene, { stay: STAY, ...VISITOR, [missing]: null })
      );

      expect(violation.constraint, missing).toBe('ck_bookings_guest');
    }
  });

  it('B-01 AC-3: a booking of an owner and a booking of a visitor are each stored @BKG-DESK-001', async () => {
    const db = openTestDb();
    const scene = await insertScene(db);

    const owned = await insertBooking(db, scene, { stay: STAY });
    const visited = await insertBooking(db, scene, {
      stay: buildStay('2027-03-13', '2027-03-15'),
      ...VISITOR,
      created_by: scene.receptionist.id,
    });

    expect([owned.owner_id, visited.owner_id, visited.created_by]).toEqual([
      scene.customer.id,
      null,
      scene.receptionist.id,
    ]);
  });
});
