// B-18 (UC-15): what a desk booking shows and offers, GET /desk/bookings/{bookingId}, GET /desk/hotels,
// and who may read them.
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { Role } from '../../../src/core/security.ts';
import type { DeskBooking, DeskHotelList } from '../../../src/features/desk/schemas.ts';
import { bearer, createSignedInUser, testApp, TODAY } from '../../support/app.ts';
import {
  createReceptionist,
  getDeskBooking,
  listDeskBookings,
  listDeskHotels,
  seedDeskBooking,
} from '../../support/desk.ts';
import { insertHotel, insertRoom, insertUser, openTestDb } from '../../support/db.ts';
import { addDays, setNow } from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;

/** What the desk offers on a booking of the stored state in a stay `from` to `to` days after today. */
async function readActions(
  app: App,
  seed: { status: StoredBookingStatus; from: number; to: number }
): Promise<string[]> {
  const hotel = await insertHotel(openTestDb());
  const receptionist = await createReceptionist(app, [hotel.id]);
  const booking = await seedDeskBooking(hotel.id, {
    from: addDays(TODAY, seed.from),
    to: addDays(TODAY, seed.to),
    status: seed.status,
  });
  const response = await getDeskBooking(app, receptionist.headers, booking.id);
  expect(response.statusCode).toBe(200);
  return response.json<DeskBooking>().actions;
}

describe('GET /desk/bookings/{bookingId}', () => {
  it('B-18 AC-4: a customer’s booking shows its state, dates, nights, room, guests and the customer with the phone @BKG-DESK-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const customer = await insertUser(db, {
      first_name: 'Kateryna',
      last_name: 'Koval',
      phone: '+380501110001',
    });
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 4),
      to: addDays(TODAY, 7),
      customer,
    });
    const room = await db
      .selectFrom('rooms')
      .select(['name', 'category'])
      .where('id', '=', booking.room_id)
      .executeTakeFirstOrThrow();

    const response = await getDeskBooking(app, receptionist.headers, booking.id);

    expect(response.statusCode).toBe(200);
    expect(response.json<DeskBooking>()).toMatchObject({
      id: booking.id,
      status: StoredBookingStatus.Requested,
      checkIn: addDays(TODAY, 4),
      checkOut: addDays(TODAY, 7),
      nights: 3,
      guests: 2,
      room: { id: booking.room_id, name: room.name, category: room.category },
      hotel: { id: hotel.id, name: hotel.name, deleted: false },
      guest: {
        kind: 'CUSTOMER',
        firstName: 'Kateryna',
        lastName: 'Koval',
        phone: '+380501110001',
      },
      rejectionReason: null,
    });
  });

  it('B-18 AC-4: a visitor’s booking shows the visitor with the phone, and a rejected one its reason @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 4),
      to: addDays(TODAY, 5),
      status: StoredBookingStatus.Rejected,
      rejectionReason: 'No rooms that night.',
      visitor: { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380509990002' },
    });

    const response = await getDeskBooking(app, receptionist.headers, booking.id);

    expect(response.json<DeskBooking>()).toMatchObject({
      status: StoredBookingStatus.Rejected,
      rejectionReason: 'No rooms that night.',
      guest: { kind: 'VISITOR', firstName: 'Ivan', lastName: 'Petrenko', phone: '+380509990002' },
    });
  });

  it('B-18 AC-4: the list shows the same booking as its details @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 4),
      to: addDays(TODAY, 5),
      visitor: { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380509990002' },
    });

    const details = await getDeskBooking(app, receptionist.headers, booking.id);
    const list = await listDeskBookings(app, receptionist.headers);

    expect(list.json<{ items: DeskBooking[] }>().items).toEqual([details.json<DeskBooking>()]);
  });

  it('B-18 AC-5: a REQUESTED booking offers CONFIRM, REQUEST_CALL and REJECT @BKG-LC-001', async () => {
    const app = await testApp();

    const actions = await readActions(app, {
      status: StoredBookingStatus.Requested,
      from: 5,
      to: 6,
    });

    expect(actions).toEqual(['CONFIRM', 'REQUEST_CALL', 'REJECT']);
  });

  it('B-18 AC-5: a NEEDS_CALL booking offers CONFIRM and REJECT, and CHANGE and CANCEL in the window @BKG-LC-001', async () => {
    const app = await testApp();

    const actions = await readActions(app, {
      status: StoredBookingStatus.NeedsCall,
      from: 5,
      to: 6,
    });

    expect(actions).toEqual(['CONFIRM', 'REJECT', 'CHANGE', 'CANCEL']);
  });

  it('B-18 AC-5: a CONFIRMED booking offers CHANGE and CANCEL only @BKG-LC-001', async () => {
    const app = await testApp();

    const actions = await readActions(app, {
      status: StoredBookingStatus.Confirmed,
      from: 5,
      to: 6,
    });

    expect(actions).toEqual(['CHANGE', 'CANCEL']);
  });

  it('B-18 AC-5: a REJECTED, CANCELLED or COMPLETED booking offers nothing @BKG-LC-001', async () => {
    const app = await testApp();

    const rejected = await readActions(app, {
      status: StoredBookingStatus.Rejected,
      from: 5,
      to: 6,
    });
    const cancelled = await readActions(app, {
      status: StoredBookingStatus.Cancelled,
      from: 5,
      to: 6,
    });
    const completed = await readActions(app, {
      status: StoredBookingStatus.Confirmed,
      from: -5,
      to: -3,
    });

    expect([rejected, cancelled, completed]).toEqual([[], [], []]);
  });

  it('B-18 AC-5: CHANGE and CANCEL end changeWindowHours before check-in in the hotel’s zone @BKG-INV-004', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb(), {
      time_zone: 'Europe/Kyiv',
      check_in_time: '14:00',
    });
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 1),
      to: addDays(TODAY, 2),
      status: StoredBookingStatus.Confirmed,
    });
    // Check-in is 14:00 in Kyiv (UTC+2 in March) = 12:00 UTC; the window is 2 hours before it.
    const readActionsAt = async (now: string) => {
      await setNow(app, now);
      const response = await getDeskBooking(app, receptionist.headers, booking.id);
      return response.json<DeskBooking>().actions;
    };

    expect(await readActionsAt(`${addDays(TODAY, 1)}T09:59:00Z`)).toEqual(['CHANGE', 'CANCEL']);
    expect(await readActionsAt(`${addDays(TODAY, 1)}T10:00:00Z`)).toEqual(['CHANGE', 'CANCEL']);
    expect(await readActionsAt(`${addDays(TODAY, 1)}T10:01:00Z`)).toEqual([]);
  });

  it('B-18 AC-6: another hotel’s booking, a missing one and a malformed id are 404 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const own = await insertHotel(db);
    const other = await insertHotel(db);
    const receptionist = await createReceptionist(app, [own.id]);
    const foreign = await seedDeskBooking(other.id, {
      from: addDays(TODAY, 2),
      to: addDays(TODAY, 3),
    });

    const another = await getDeskBooking(app, receptionist.headers, foreign.id);
    const missing = await getDeskBooking(
      app,
      receptionist.headers,
      '00000000-0000-4000-8000-000000000000'
    );
    const malformed = await getDeskBooking(app, receptionist.headers, 'not-an-id');

    expect([another.statusCode, missing.statusCode, malformed.statusCode]).toEqual([404, 404, 404]);
  });

  it('B-18 AC-6: another receptionist of the same hotel reads the booking, one of another hotel does not @BKG-AUTH-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const colleague = await createReceptionist(app, [hotel.id]);
    const stranger = await createReceptionist(app, [(await insertHotel(db)).id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 2),
      to: addDays(TODAY, 3),
    });

    const shared = await getDeskBooking(app, colleague.headers, booking.id);
    const foreign = await getDeskBooking(app, stranger.headers, booking.id);

    expect([shared.statusCode, foreign.statusCode]).toEqual([200, 404]);
  });

  it('B-18 AC-6: without a session 401, a customer or an admin 403 on every operation @BKG-AUTH-001', async () => {
    const app = await testApp();
    const customer = await createSignedInUser(app, Role.Customer);
    const admin = await createSignedInUser(app, Role.Admin);
    const id = '00000000-0000-4000-8000-000000000000';
    const reads = [
      (headers: { authorization: string } | undefined) => listDeskHotels(app, headers),
      (headers: { authorization: string } | undefined) => listDeskBookings(app, headers),
      (headers: { authorization: string } | undefined) => getDeskBooking(app, headers, id),
    ];

    for (const read of reads) {
      expect((await read(undefined)).statusCode).toBe(401);
      expect((await read(bearer(customer.session))).statusCode).toBe(403);
      expect((await read(bearer(admin.session))).statusCode).toBe(403);
    }
  });
});

describe('GET /desk/hotels', () => {
  it('B-18 AC-6: lists only the hotels they serve, by name, with their rooms that are not deleted @BKG-DESK-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const second = await insertHotel(db, { name: 'QA Hotel B' });
    const first = await insertHotel(db, { name: 'QA Hotel A' });
    const deleted = await insertHotel(db, { deleted_at: new Date('2027-01-01T00:00:00Z') });
    const foreign = await insertHotel(db);
    const receptionist = await createReceptionist(app, [second.id, first.id, deleted.id]);
    const roomB = await insertRoom(db, first.id, { name: 'QA Room B', capacity: 3 });
    const roomA = await insertRoom(db, first.id, { name: 'QA Room A', category: 'SUITE' });
    await insertRoom(db, first.id, { deleted_at: new Date('2027-01-01T00:00:00Z') });
    await insertRoom(db, foreign.id);

    const response = await listDeskHotels(app, receptionist.headers);

    expect(response.statusCode).toBe(200);
    expect(response.json<DeskHotelList>().items).toEqual([
      {
        id: first.id,
        name: 'QA Hotel A',
        timeZone: first.time_zone,
        rooms: [
          { id: roomA.id, name: 'QA Room A', category: 'SUITE', capacity: 2 },
          { id: roomB.id, name: 'QA Room B', category: 'DOUBLE', capacity: 3 },
        ],
      },
      { id: second.id, name: 'QA Hotel B', timeZone: second.time_zone, rooms: [] },
    ]);
  });

  it('B-18 AC-6: a receptionist without a hotel gets an empty list @BKG-DESK-001', async () => {
    const app = await testApp();
    const receptionist = await createReceptionist(app, []);

    const response = await listDeskHotels(app, receptionist.headers);

    expect(response.json<DeskHotelList>().items).toEqual([]);
  });
});
