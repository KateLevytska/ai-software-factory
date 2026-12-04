// B-11 AC-6: POST /test/bookings — a booking of any dates and stored state for QA; BKG-INV-001 and the
// capacity still hold, also when two requests arrive together.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import { createUser, readProblem, readProblemFields, testApp } from '../../support/app.ts';
import {
  insertHotel,
  insertRoom,
  openTestDb,
  waitUntilBlockedOnRowLock,
} from '../../support/db.ts';
import {
  addDays,
  buildTestBooking,
  createCustomerId,
  makeTestBooking,
  postTestBooking,
  setNow,
} from '../../support/stays.ts';

const { maxNights } = PRODUCT_CONFIG.domain.stay;
const { currency } = PRODUCT_CONFIG.identity;

/** A hotel's room with a customer to book it for. */
async function setUpRoom(
  app: Awaited<ReturnType<typeof testApp>>,
  overrides: Record<string, unknown> = {}
) {
  const db = openTestDb();
  const hotel = await insertHotel(db);
  const room = await insertRoom(db, hotel.id, {
    capacity: 2,
    price_per_night: '150.25',
    ...overrides,
  });
  return { db, hotel, room, customerId: await createCustomerId(app) };
}

describe('a test booking', () => {
  it('B-11 AC-6: a stay that overlaps an active booking of the room is 409 naming the rule and stores nothing @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app);
    const stay = { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' };
    await makeTestBooking(app, buildTestBooking(stay));

    const overlap = await postTestBooking(
      app,
      buildTestBooking({ ...stay, checkIn: '2027-03-12', checkOut: '2027-03-14' })
    );
    const inside = await postTestBooking(
      app,
      buildTestBooking({ ...stay, checkIn: '2027-03-11', checkOut: '2027-03-12' })
    );

    expect(overlap.statusCode).toBe(409);
    expect(readProblem(overlap).rule).toBe(RuleId.BkgInv001);
    expect(inside.statusCode).toBe(409);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
  });

  it('B-11 AC-6: touching stays, and a stay over a cancelled or a rejected booking, are accepted @BKG-INV-001', async () => {
    const app = await testApp();
    const { room, customerId } = await setUpRoom(app);
    const stay = { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' };
    await makeTestBooking(app, buildTestBooking(stay, { status: StoredBookingStatus.Cancelled }));
    await makeTestBooking(
      app,
      buildTestBooking(stay, { status: StoredBookingStatus.Rejected, rejectionReason: 'Full.' })
    );
    await makeTestBooking(app, buildTestBooking(stay, { status: StoredBookingStatus.Confirmed }));

    const before = await postTestBooking(
      app,
      buildTestBooking({ ...stay, checkIn: '2027-03-08', checkOut: '2027-03-10' })
    );
    const after = await postTestBooking(
      app,
      buildTestBooking({ ...stay, checkIn: '2027-03-13', checkOut: '2027-03-14' })
    );

    expect(before.statusCode).toBe(201);
    expect(after.statusCode).toBe(201);
  });

  it('B-11 AC-6: two requests for the same free stay at once book it once and the other is 409 @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app);
    const body = buildTestBooking({
      roomId: room.id,
      customerId,
      checkIn: '2027-04-01',
      checkOut: '2027-04-03',
    });

    const codes = (await Promise.all([postTestBooking(app, body), postTestBooking(app, body)]))
      .map(response => response.statusCode)
      .sort();

    expect(codes).toEqual([201, 409]);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(1);
  });

  it('B-11 AC-6: more guests than the capacity is 422 naming the capacity, the capacity itself is accepted @BKG-INV-002', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app, { capacity: 2 });
    const stay = { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' };

    const tooMany = await postTestBooking(app, buildTestBooking(stay, { guests: 3 }));
    const full = await postTestBooking(app, buildTestBooking(stay, { guests: 2 }));

    expect(tooMany.statusCode).toBe(422);
    expect(readProblem(tooMany)).toMatchObject({ rule: RuleId.BkgInv002 });
    expect(readProblem(tooMany).detail).toContain('2');
    expect(readProblemFields(tooMany)).toEqual(['guests']);
    expect(full.statusCode).toBe(201);
    expect(
      await db.selectFrom('bookings').select('guests').where('room_id', '=', room.id).execute()
    ).toEqual([{ guests: 2 }]);
  });

  it('B-11 AC-6: a change of the capacity that holds the room goes first and the booking is then judged by the new capacity @BKG-INV-002', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app, { capacity: 3 });
    const holder = openTestDb();
    let request: ReturnType<typeof postTestBooking> | undefined;

    await holder.transaction().execute(async trx => {
      // The change of the capacity, as the admin's save takes the room: exclusively.
      await trx.selectFrom('rooms').select('id').where('id', '=', room.id).forUpdate().execute();
      request = postTestBooking(
        app,
        buildTestBooking(
          { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' },
          { guests: 3 }
        )
      );
      await waitUntilBlockedOnRowLock(holder);
      await trx.updateTable('rooms').set({ capacity: 1 }).where('id', '=', room.id).execute();
    });

    expect((await request)?.statusCode).toBe(422);
    expect(
      await db.selectFrom('bookings').select('id').where('room_id', '=', room.id).execute()
    ).toHaveLength(0);
  });

  it('B-11 AC-6: an unknown, a malformed and a deleted room are 404 and an unknown customer is 422 @BKG-RES-003', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app);
    await db
      .updateTable('rooms')
      .set({ deleted_at: new Date() })
      .where('id', '=', room.id)
      .execute();
    const stay = { customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' };
    const live = await setUpRoom(app);

    for (const roomId of [randomUUID(), 'nothing', room.id]) {
      expect((await postTestBooking(app, buildTestBooking({ ...stay, roomId }))).statusCode).toBe(
        404
      );
    }
    const stranger = await postTestBooking(
      app,
      buildTestBooking({ ...stay, roomId: live.room.id, customerId: randomUUID() })
    );
    expect(stranger.statusCode).toBe(422);
    expect(readProblemFields(stranger)).toEqual(['customerId']);
  });

  it("B-11 AC-6: a stay that ended is COMPLETED, one that began is IN_PROGRESS and one still to come stays CONFIRMED, by the hotel's zone and the product's now @BKG-LC-001 @BKG-INV-004", async () => {
    const app = await testApp();
    const { db, hotel, customerId } = await setUpRoom(app);
    const bookConfirmed = async (checkIn: string, checkOut: string): Promise<string> => {
      const room = await insertRoom(db, hotel.id);
      const body = buildTestBooking(
        { roomId: room.id, customerId, checkIn, checkOut },
        { status: StoredBookingStatus.Confirmed }
      );
      return (await makeTestBooking(app, body)).status;
    };
    // 11:59 UTC is 13:59 in Kyiv: a stay that begins today has not begun, the check-in time being 14:00.
    await setNow(app, '2027-03-01T11:59:00Z');
    const before = [
      await bookConfirmed('2027-02-10', '2027-02-12'),
      await bookConfirmed('2027-02-27', '2027-03-01'),
      await bookConfirmed('2027-03-01', '2027-03-03'),
      await bookConfirmed('2027-03-02', '2027-03-03'),
    ];
    await setNow(app, '2027-03-01T12:00:00Z');
    const after = [
      await bookConfirmed('2027-03-01', '2027-03-03'),
      await bookConfirmed('2027-02-28', '2027-03-02'),
      await bookConfirmed('2027-03-02', '2027-03-03'),
    ];

    expect(before).toEqual(['COMPLETED', 'COMPLETED', 'CONFIRMED', 'CONFIRMED']);
    expect(after).toEqual(['IN_PROGRESS', 'IN_PROGRESS', 'CONFIRMED']);
  });

  it('B-11 AC-6: the price is nights × the price of the night in the product currency and a stored state other than CONFIRMED is answered as it is @BKG-INV-001', async () => {
    const app = await testApp();
    const { db, room, customerId } = await setUpRoom(app);

    const booking = await makeTestBooking(
      app,
      buildTestBooking(
        { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-13' },
        { status: StoredBookingStatus.NeedsCall, createdAt: '2027-02-01T10:00:00Z' }
      )
    );

    expect(booking).toMatchObject({ status: 'NEEDS_CALL', price: { amount: 450.75, currency } });
    const stored = await db
      .selectFrom('bookings')
      .selectAll()
      .where('id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({
      price: '450.75',
      price_per_night: '150.25',
      owner_id: customerId,
      created_by: customerId,
    });
    expect(stored.created_at.toISOString()).toBe('2027-02-01T10:00:00.000Z');
  });

  it('B-11 AC-6: a visitor is booked by a receptionist of the hotel before any admin and exactly one of a customer and a visitor is asked for @BKG-DESK-001', async () => {
    const app = await testApp();
    const { db, hotel, room, customerId } = await setUpRoom(app);
    const receptionist = await createUser(app, { role: Role.Receptionist, hotelIds: [hotel.id] });
    await createUser(app, { role: Role.Admin });
    const stay = { roomId: room.id, checkIn: '2027-03-10', checkOut: '2027-03-12' };
    const visitor = { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380501234567' };

    const withBoth = await postTestBooking(
      app,
      buildTestBooking({ ...stay, customerId }, { visitor })
    );
    const withNone = await postTestBooking(
      app,
      buildTestBooking({ ...stay, customerId }, { customerId: undefined })
    );
    const booked = await makeTestBooking(
      app,
      buildTestBooking({ ...stay, customerId }, { customerId: undefined, visitor })
    );

    expect(withBoth.statusCode).toBe(422);
    expect(withNone.statusCode).toBe(422);
    const stored = await db
      .selectFrom('bookings')
      .selectAll()
      .where('id', '=', booked.id)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({
      owner_id: null,
      created_by: receptionist.id,
      visitor_first_name: 'Ivan',
      visitor_last_name: 'Petrenko',
      visitor_phone: '+380501234567',
    });
  });

  it('B-11 AC-6: a rejected booking needs its reason, and a stay of no night or of too many is 422 @BKG-LC-001 @BKG-INV-003', async () => {
    const app = await testApp();
    const { room, customerId } = await setUpRoom(app);
    const stay = { roomId: room.id, customerId, checkIn: '2027-03-10', checkOut: '2027-03-12' };

    const noReason = await postTestBooking(
      app,
      buildTestBooking(stay, { status: StoredBookingStatus.Rejected })
    );
    const same = await postTestBooking(app, buildTestBooking({ ...stay, checkOut: '2027-03-10' }));
    const tooLong = await postTestBooking(
      app,
      buildTestBooking({
        ...stay,
        checkOut: addDays(stay.checkIn, maxNights + 1),
      })
    );
    const badInstant = await postTestBooking(
      app,
      buildTestBooking(stay, { createdAt: '2027-03-01T23:59:60Z' })
    );

    expect(readProblemFields(noReason)).toEqual(['rejectionReason']);
    expect(readProblemFields(same)).toEqual(['checkOut']);
    expect(readProblemFields(tooLong)).toEqual(['checkOut']);
    expect(readProblemFields(badInstant)).toEqual(['createdAt']);
    const noYear = await postTestBooking(
      app,
      buildTestBooking(stay, { createdAt: '0000-01-01T00:00:00Z' })
    );
    expect(readProblemFields(noYear)).toEqual(['createdAt']);
  });

  it('B-11 AC-6: without the test switch the route is 404 @BKG-INV-001', async () => {
    const app = await testApp({ enableTestSupport: false });

    expect((await postTestBooking(app, {})).statusCode).toBe(404);
  });
});
