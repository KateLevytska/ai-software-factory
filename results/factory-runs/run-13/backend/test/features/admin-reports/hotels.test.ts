// B-26 AC-2 … AC-6: GET /admin/reports/hotels (UC-22, BKG-RPT-001, BKG-REV-001) — the bookings made, the
// nights and the revenue inside the period, the mean rating, the period's limits, a deleted hotel.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { StoredBookingStatus } from '../../../src/core/db-schema.ts';
import { PRODUCT_CONFIG } from '../../../src/core/product.config.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { HotelsReport } from '../../../src/features/admin-reports/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import {
  buildStay,
  insertBooking,
  insertHotel,
  insertReview,
  insertRoom,
  insertScene,
  openTestDb,
} from '../../support/db.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { getHotelsReport } from '../../support/reports.ts';
import { setNow } from '../../support/stays.ts';

const DAY = '2027-03-01';
const MADE_EARLIER = new Date('2027-01-10T10:00:00Z');
const { currency } = PRODUCT_CONFIG.identity;

/** A booking of a room of its own, made before the period unless `createdAt` says otherwise. */
async function bookRoom(
  db: ReturnType<typeof openTestDb>,
  scene: Awaited<ReturnType<typeof insertScene>>,
  values: { stay: string; price: string; status: StoredBookingStatus; createdAt?: Date }
) {
  const room = await insertRoom(db, scene.hotel.id);
  return insertBooking(
    db,
    { ...scene, room },
    {
      stay: values.stay,
      price: values.price,
      status: values.status,
      created_at: values.createdAt ?? MADE_EARLIER,
    }
  );
}

async function readOwnRow(
  app: Awaited<ReturnType<typeof testApp>>,
  hotelId: string,
  period: { from: string; to: string }
) {
  const admin = await createAdminHeaders(app);
  const response = await getHotelsReport(app, admin, { ...period, hotelId });
  expect(response.statusCode).toBe(200);
  return response.json<HotelsReport>();
}

describe('GET /admin/reports/hotels: bookings and reviews', () => {
  it('B-26 AC-2: counts the bookings made in the period, in any state, by the hotel zone day @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);
    // 23:30 UTC on 28 February is 01:30 on 1 March in Kyiv: made on the day.
    await bookRoom(db, scene, {
      stay: buildStay('2027-06-10', '2027-06-11'),
      price: '100.00',
      status: StoredBookingStatus.Requested,
      createdAt: new Date('2027-02-28T23:30:00Z'),
    });
    await bookRoom(db, scene, {
      stay: buildStay('2027-06-12', '2027-06-13'),
      price: '100.00',
      status: StoredBookingStatus.Cancelled,
      createdAt: new Date(`${DAY}T15:00:00Z`),
    });
    await bookRoom(db, scene, {
      stay: buildStay('2027-06-14', '2027-06-15'),
      price: '100.00',
      status: StoredBookingStatus.Confirmed,
    });

    const report = await readOwnRow(app, scene.hotel.id, { from: DAY, to: DAY });

    expect(report.items).toEqual([
      expect.objectContaining({
        hotelId: scene.hotel.id,
        name: scene.hotel.name,
        bookingsCreated: 2,
      }),
    ]);
  });

  it('B-26 AC-2: the mean rating is of the reviews left in the period, to one decimal, null without a rating @BKG-REV-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);
    const stay = '[2027-02-01,2027-02-03)';
    const review = async (rating: number | null, at: string) => {
      const booking = await bookRoom(db, scene, {
        stay,
        price: '200.00',
        status: StoredBookingStatus.Confirmed,
      });
      // A review has a rating or a comment (BKG-REV-001): one without a rating says something.
      const comment = rating === null ? 'A comment without stars.' : null;
      await insertReview(db, { booking_id: booking.id, rating, comment, created_at: new Date(at) });
    };
    await review(5, `${DAY}T09:00:00Z`);
    await review(4, `${DAY}T10:00:00Z`);
    await review(4, `${DAY}T11:00:00Z`);
    await review(null, `${DAY}T12:00:00Z`);
    await review(1, '2027-02-20T12:00:00Z');
    const bare = await insertScene(db);
    const bareBooking = await bookRoom(db, bare, {
      stay,
      price: '200.00',
      status: StoredBookingStatus.Confirmed,
    });
    await insertReview(db, {
      booking_id: bareBooking.id,
      rating: null,
      comment: 'A comment without stars.',
      created_at: new Date(`${DAY}T12:00:00Z`),
    });

    const rated = await readOwnRow(app, scene.hotel.id, { from: DAY, to: DAY });
    const unrated = await readOwnRow(app, bare.hotel.id, { from: DAY, to: DAY });

    expect(rated.items[0]?.meanRating).toBe(4.3);
    expect(unrated.items[0]?.meanRating).toBeNull();
    expect(unrated.empty).toBe(false);
  });
});

describe('GET /admin/reports/hotels: nights and revenue', () => {
  it('B-26 AC-3: counts the nights of a stay inside the period and their share of the price, whenever it was made @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);
    // Five nights, 26 February to 2 March, 100 each: the nights of 27 and 28 February and of 1 March are in.
    await bookRoom(db, scene, {
      stay: buildStay('2027-02-26', '2027-03-03'),
      price: '500.00',
      status: StoredBookingStatus.Confirmed,
    });
    // Three nights at 100, one inside: a third of the price, not a rounded one.
    await bookRoom(db, scene, {
      stay: buildStay('2027-03-01', '2027-03-04'),
      price: '100.00',
      status: StoredBookingStatus.Confirmed,
    });
    // Entirely before the period, and one that starts after it.
    await bookRoom(db, scene, {
      stay: buildStay('2027-02-10', '2027-02-12'),
      price: '900.00',
      status: StoredBookingStatus.Confirmed,
    });
    await bookRoom(db, scene, {
      stay: buildStay('2027-03-02', '2027-03-04'),
      price: '900.00',
      status: StoredBookingStatus.Confirmed,
    });

    const report = await readOwnRow(app, scene.hotel.id, { from: '2027-02-27', to: DAY });

    // Three nights of the first (27, 28, 1) = 300, and a third of 100 of the second.
    expect(report.items[0]).toMatchObject({
      nights: 4,
      revenue: { amount: 333.33, currency },
      bookingsCreated: 0,
    });
  });

  it('B-26 AC-3: a booking that is waiting, called about, rejected or cancelled brings no night and no revenue @BKG-LC-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);
    const states = [
      StoredBookingStatus.Requested,
      StoredBookingStatus.NeedsCall,
      StoredBookingStatus.Rejected,
      StoredBookingStatus.Cancelled,
    ];
    for (const [index, status] of states.entries()) {
      const room = await insertRoom(db, scene.hotel.id);
      await insertBooking(
        db,
        { ...scene, room },
        {
          stay: buildStay('2027-02-26', '2027-03-03'),
          price: '500.00',
          status,
          rejection_reason: status === StoredBookingStatus.Rejected ? `no room ${index}` : null,
          created_at: MADE_EARLIER,
        }
      );
    }

    const report = await readOwnRow(app, scene.hotel.id, { from: '2027-02-27', to: DAY });

    expect(report.items[0]).toMatchObject({ nights: 0, revenue: { amount: 0, currency } });
    expect(report.empty).toBe(true);
  });
});

describe('GET /admin/reports/hotels: the period', () => {
  it('B-26 AC-4: a period that ends after today in the hotel zone, or before it starts, is a 422 at `to` @BKG-INV-004', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const hotel = await insertHotel(db, { time_zone: 'Europe/Kyiv' });
    await setNow(app, `${DAY}T23:30:00Z`);
    const samoa = await insertHotel(db, { time_zone: 'Pacific/Pago_Pago' });

    const kyiv = await getHotelsReport(app, admin, {
      from: DAY,
      to: '2027-03-02',
      hotelId: hotel.id,
    });
    const late = await getHotelsReport(app, admin, {
      from: DAY,
      to: '2027-03-02',
      hotelId: samoa.id,
    });
    const backwards = await getHotelsReport(app, admin, { from: DAY, to: '2027-02-28' });

    expect(kyiv.statusCode).toBe(200);
    expect(late.statusCode).toBe(422);
    expect(readProblemFields(late)).toContain('to');
    expect(readProblem(late).rule).toBe(RuleId.BkgRpt001);
    expect(backwards.statusCode).toBe(422);
    expect(readProblemFields(backwards)).toContain('to');
  });

  it('B-26 AC-4: an unknown hotel is a 404 @BKG-RPT-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const response = await getHotelsReport(app, admin, {
      from: DAY,
      to: DAY,
      hotelId: randomUUID(),
    });

    expect(response.statusCode).toBe(404);
  });
});

describe('GET /admin/reports/hotels: empty, deleted hotels, access', () => {
  it('B-26 AC-5: with nothing in the period `empty` is true although the hotel has its row of zeros @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const scene = await insertScene(db);

    const report = await readOwnRow(app, scene.hotel.id, { from: DAY, to: DAY });

    expect(report).toEqual({
      items: [expect.objectContaining({ bookingsCreated: 0, nights: 0, meanRating: null })],
      empty: true,
    });
  });

  it('B-26 AC-6: a deleted hotel with a booking in the period keeps its row and name; one without is not listed @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const used = await insertScene(db);
    const idle = await insertScene(db);
    await bookRoom(db, used, {
      stay: buildStay('2027-02-26', '2027-03-03'),
      price: '500.00',
      status: StoredBookingStatus.Confirmed,
    });
    await db
      .updateTable('hotels')
      .set({ deleted_at: new Date(`${DAY}T11:00:00Z`) })
      .where('id', 'in', [used.hotel.id, idle.hotel.id])
      .execute();

    const report = (await getHotelsReport(app, admin, { from: DAY, to: DAY })).json<HotelsReport>();
    const filtered = await getHotelsReport(app, admin, {
      from: DAY,
      to: DAY,
      hotelId: used.hotel.id,
    });

    const byId = new Map(report.items.map(item => [item.hotelId, item]));
    expect(byId.get(used.hotel.id)).toMatchObject({
      name: used.hotel.name,
      nights: 1,
      revenue: { amount: 100, currency },
    });
    expect(byId.has(idle.hotel.id)).toBe(false);
    expect(filtered.statusCode).toBe(404);
  });

  it('B-26 AC-6: without a session the report is 401, for a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const query = { from: DAY, to: DAY };
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createSignedInUser(app, Role.Receptionist);

    const anonymous = await getHotelsReport(app, {}, query);
    const asCustomer = await getHotelsReport(app, bearer(customer.session), query);
    const asReceptionist = await getHotelsReport(app, bearer(receptionist.session), query);

    expect([anonymous.statusCode, asCustomer.statusCode, asReceptionist.statusCode]).toEqual([
      401, 403, 403,
    ]);
  });
});
