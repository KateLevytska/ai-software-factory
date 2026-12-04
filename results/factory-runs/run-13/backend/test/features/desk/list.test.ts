// B-18 (UC-15): GET /desk/bookings — the bookings of the receptionist's own hotels, the period, the
// filters and the order. A read never writes (BKG-LC-001).
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import type { DeskBookingPage } from '../../../src/features/desk/schemas.ts';
import { readProblem, readProblemFields, testApp, TODAY } from '../../support/app.ts';
import { createReceptionist, listDeskBookings, seedDeskBooking } from '../../support/desk.ts';
import { insertHotel, insertRoom, insertUser, openTestDb } from '../../support/db.ts';
import { addDays } from '../../support/stays.ts';

type App = Awaited<ReturnType<typeof testApp>>;
type Receptionist = Awaited<ReturnType<typeof createReceptionist>>;

async function readPage(
  app: App,
  receptionist: Receptionist,
  query: Record<string, string | number | string[]> = {}
): Promise<DeskBookingPage> {
  const response = await listDeskBookings(app, receptionist.headers, query);
  expect(response.statusCode).toBe(200);
  return response.json<DeskBookingPage>();
}

const listIds = (page: DeskBookingPage): string[] => page.items.map(booking => booking.id);

describe('GET /desk/bookings', () => {
  it('B-18 AC-1: lists only the bookings of the receptionist’s hotels @BKG-DESK-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const own = await insertHotel(db);
    const other = await insertHotel(db);
    const receptionist = await createReceptionist(app, [own.id]);
    const mine = await seedDeskBooking(own.id, { from: addDays(TODAY, 5), to: addDays(TODAY, 7) });
    await seedDeskBooking(other.id, { from: addDays(TODAY, 5), to: addDays(TODAY, 7) });

    const page = await readPage(app, receptionist);

    expect(listIds(page)).toEqual([mine.id]);
    expect(page.total).toBe(1);
  });

  it('B-18 AC-1: the stays not over yet come by check-in ascending, then those over by check-in descending, then by id @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const buildStayOf = (from: number, to: number) => ({
      from: addDays(TODAY, from),
      to: addDays(TODAY, to),
    });
    const overEarly = await seedDeskBooking(hotel.id, buildStayOf(-20, -18));
    const overLate = await seedDeskBooking(hotel.id, buildStayOf(-5, -3));
    const endsToday = await seedDeskBooking(hotel.id, buildStayOf(-2, 0));
    const inProgress = await seedDeskBooking(hotel.id, buildStayOf(-1, 2));
    const soon = await seedDeskBooking(hotel.id, buildStayOf(1, 3));
    const later = await seedDeskBooking(hotel.id, buildStayOf(10, 12));

    const page = await readPage(app, receptionist);

    expect(listIds(page)).toEqual(
      [inProgress, soon, later, endsToday, overLate, overEarly].map(booking => booking.id)
    );
  });

  it('B-18 AC-1: bookings of the same day come by id @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const stay = { from: addDays(TODAY, 4), to: addDays(TODAY, 6) };
    const bookings = [
      await seedDeskBooking(hotel.id, stay),
      await seedDeskBooking(hotel.id, stay),
      await seedDeskBooking(hotel.id, stay),
    ];

    const page = await readPage(app, receptionist);

    expect(listIds(page)).toEqual(bookings.map(booking => booking.id).sort());
  });

  it('B-18 AC-1: a page holds domain.pages.desk bookings, the total counts them all and the next page goes on @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const size = PRODUCT_CONFIG.domain.pages.desk;
    for (let day = 1; day <= size + 1; day++) {
      await seedDeskBooking(hotel.id, { from: addDays(TODAY, day), to: addDays(TODAY, day + 1) });
    }

    const first = await readPage(app, receptionist);
    const second = await readPage(app, receptionist, { page: 1 });

    expect([first.items.length, first.total, first.page, first.size]).toEqual([
      size,
      size + 1,
      0,
      size,
    ]);
    expect(second.items.length).toBe(1);
    expect(first.items.map(booking => booking.checkIn)).not.toContain(second.items[0]?.checkIn);
  });

  it('B-18 AC-1: a deleted hotel’s bookings stay listed for its receptionist @BKG-DESK-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db, { deleted_at: new Date('2027-01-01T00:00:00Z') });
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 3),
      to: addDays(TODAY, 4),
    });

    const page = await readPage(app, receptionist);

    expect(listIds(page)).toEqual([booking.id]);
    expect(page.items[0]?.hotel.deleted).toBe(true);
  });

  it('B-18 AC-2: without a period every booking is listed @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const old = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, -90),
      to: addDays(TODAY, -88),
    });
    const far = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 200),
      to: addDays(TODAY, 202),
    });

    const page = await readPage(app, receptionist);

    expect(listIds(page).sort()).toEqual([old.id, far.id].sort());
  });

  it('B-18 AC-2: with a period only the stays that overlap it are listed, the check-out day excluded @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const findDay = (offset: number) => addDays(TODAY, offset);
    const before = await seedDeskBooking(hotel.id, { from: findDay(1), to: findDay(10) });
    const endsAtStart = await seedDeskBooking(hotel.id, { from: findDay(5), to: findDay(10) });
    const inside = await seedDeskBooking(hotel.id, { from: findDay(11), to: findDay(12) });
    const startsAtEnd = await seedDeskBooking(hotel.id, { from: findDay(14), to: findDay(16) });
    const after = await seedDeskBooking(hotel.id, { from: findDay(15), to: findDay(17) });

    const page = await readPage(app, receptionist, { from: findDay(10), to: findDay(14) });

    expect(listIds(page).sort()).toEqual([inside.id, startsAtEnd.id].sort());
    expect(listIds(page)).not.toContain(before.id);
    expect(listIds(page)).not.toContain(endsAtStart.id);
    expect(listIds(page)).not.toContain(after.id);
  });

  it('B-18 AC-2: one date of the period alone is 422 naming the other field @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);

    const onlyFrom = await listDeskBookings(app, receptionist.headers, { from: TODAY });
    const onlyTo = await listDeskBookings(app, receptionist.headers, { to: TODAY });

    expect(onlyFrom.statusCode).toBe(422);
    expect(readProblemFields(onlyFrom)).toEqual(['to']);
    expect(readProblem(onlyFrom).rule).toBe(RuleId.BkgDesk001);
    expect(onlyTo.statusCode).toBe(422);
    expect(readProblemFields(onlyTo)).toEqual(['from']);
  });

  it('B-18 AC-2: a reversed period is 422 at `to`, a one-day period is accepted @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);

    const reversed = await listDeskBookings(app, receptionist.headers, {
      from: addDays(TODAY, 3),
      to: addDays(TODAY, 2),
    });
    const oneDay = await listDeskBookings(app, receptionist.headers, { from: TODAY, to: TODAY });

    expect(reversed.statusCode).toBe(422);
    expect(readProblemFields(reversed)).toEqual(['to']);
    expect(oneDay.statusCode).toBe(200);
  });

  it('B-18 AC-3: the room narrows the list; a room of another hotel is 404 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const first = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, 2),
      to: addDays(TODAY, 3),
    });
    await seedDeskBooking(hotel.id, { from: addDays(TODAY, 2), to: addDays(TODAY, 3) });
    const foreignRoom = await insertRoom(db, (await insertHotel(db)).id);

    const page = await readPage(app, receptionist, { roomId: first.room_id });
    const foreign = await listDeskBookings(app, receptionist.headers, { roomId: foreignRoom.id });
    const malformed = await listDeskBookings(app, receptionist.headers, { roomId: 'not-an-id' });

    expect(listIds(page)).toEqual([first.id]);
    expect(foreign.statusCode).toBe(404);
    expect(malformed.statusCode).toBe(404);
  });

  it('B-18 AC-3: the hotel narrows the list of a receptionist of two; a hotel not theirs is 404 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const [first, second, foreign] = [
      await insertHotel(db),
      await insertHotel(db),
      await insertHotel(db),
    ] as const;
    const receptionist = await createReceptionist(app, [first.id, second.id]);
    const inFirst = await seedDeskBooking(first.id, {
      from: addDays(TODAY, 2),
      to: addDays(TODAY, 3),
    });
    await seedDeskBooking(second.id, { from: addDays(TODAY, 2), to: addDays(TODAY, 3) });

    const page = await readPage(app, receptionist, { hotelId: first.id });
    const notTheirs = await listDeskBookings(app, receptionist.headers, { hotelId: foreign.id });

    expect(listIds(page)).toEqual([inFirst.id]);
    expect(notTheirs.statusCode).toBe(404);
  });

  it('B-18 AC-3: several states narrow the list, the derived ones by the hotel’s clock @BKG-LC-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);
    const buildStayOf = (from: number, to: number) => ({
      from: addDays(TODAY, from),
      to: addDays(TODAY, to),
    });
    const requested = await seedDeskBooking(hotel.id, buildStayOf(3, 4));
    const confirmed = await seedDeskBooking(hotel.id, {
      ...buildStayOf(5, 6),
      status: StoredBookingStatus.Confirmed,
    });
    const inProgress = await seedDeskBooking(hotel.id, {
      ...buildStayOf(-1, 2),
      status: StoredBookingStatus.Confirmed,
    });
    const completed = await seedDeskBooking(hotel.id, {
      ...buildStayOf(-5, -3),
      status: StoredBookingStatus.Confirmed,
    });
    const cancelled = await seedDeskBooking(hotel.id, {
      ...buildStayOf(7, 8),
      status: StoredBookingStatus.Cancelled,
    });

    const listIdsByStatus = async (status: string[]) =>
      listIds(await readPage(app, receptionist, { status }));

    expect(await listIdsByStatus(['REQUESTED', 'CANCELLED'])).toEqual([requested.id, cancelled.id]);
    expect(await listIdsByStatus(['CONFIRMED'])).toEqual([confirmed.id]);
    expect(await listIdsByStatus(['IN_PROGRESS'])).toEqual([inProgress.id]);
    expect(await listIdsByStatus(['COMPLETED'])).toEqual([completed.id]);
    expect(await listIdsByStatus(['CONFIRMED', 'COMPLETED'])).toEqual([confirmed.id, completed.id]);
  });

  it('B-18 AC-3: a part of the guest’s name or phone narrows the list, for customers and visitors alike @BKG-DESK-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const customer = await insertUser(db, {
      first_name: 'Kateryna',
      last_name: 'Koval',
      phone: '+380501110001',
    });
    const stay = { from: addDays(TODAY, 2), to: addDays(TODAY, 3) };
    const byAccount = await seedDeskBooking(hotel.id, { ...stay, customer });
    const byVisitor = await seedDeskBooking(hotel.id, {
      ...stay,
      visitor: { firstName: 'Ivan', lastName: 'Petrenko', phone: '+380509990002' },
    });

    const listIdsByGuest = async (guest: string) =>
      listIds(await readPage(app, receptionist, { guest }));

    expect(await listIdsByGuest('kATer')).toEqual([byAccount.id]);
    expect(await listIdsByGuest('koval')).toEqual([byAccount.id]);
    expect(await listIdsByGuest('Kateryna Ko')).toEqual([byAccount.id]);
    expect(await listIdsByGuest('0001')).toEqual([byAccount.id]);
    expect(await listIdsByGuest('petr')).toEqual([byVisitor.id]);
    expect(await listIdsByGuest('990002')).toEqual([byVisitor.id]);
    expect(await listIdsByGuest('nobody')).toEqual([]);
    expect(await listIdsByGuest('%')).toEqual([]);
  });

  it('B-18 AC-1: listing twice leaves the stored states unchanged @BKG-LC-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const hotel = await insertHotel(db);
    const receptionist = await createReceptionist(app, [hotel.id]);
    const booking = await seedDeskBooking(hotel.id, {
      from: addDays(TODAY, -5),
      to: addDays(TODAY, -3),
      status: StoredBookingStatus.Confirmed,
    });

    await readPage(app, receptionist);
    await readPage(app, receptionist);

    const stored = await db
      .selectFrom('bookings')
      .select('status')
      .where('id', '=', booking.id)
      .executeTakeFirstOrThrow();
    expect(stored.status).toBe(StoredBookingStatus.Confirmed);
  });

  it('B-18 AC-1: a size above 50 and an unknown parameter are 422 @BKG-DESK-001', async () => {
    const app = await testApp();
    const hotel = await insertHotel(openTestDb());
    const receptionist = await createReceptionist(app, [hotel.id]);

    const tooLarge = await listDeskBookings(app, receptionist.headers, { size: 51 });
    const unknown = await listDeskBookings(app, receptionist.headers, { stars: 4 });

    expect(tooLarge.statusCode).toBe(422);
    expect(readProblemFields(tooLarge)).toEqual(['size']);
    expect(unknown.statusCode).toBe(422);
  });
});
