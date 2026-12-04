// B-26 AC-1, AC-4, AC-5, AC-6: GET /admin/reports/staff (UC-22, BKG-RPT-001) — the actions of each
// receptionist in a period, the archived ones only with an action, the period's limits in the hotel's zone.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BookingEventType, UserStatus } from '../../../src/core/db-schema.ts';
import { RuleId } from '../../../src/core/rule-id.ts';
import { Role } from '../../../src/core/security.ts';
import type { StaffReport } from '../../../src/features/admin-reports/schemas.ts';
import {
  bearer,
  createSignedInUser,
  readProblem,
  readProblemFields,
  testApp,
} from '../../support/app.ts';
import { insertHotel, insertScene, insertUser, openTestDb } from '../../support/db.ts';
import { createAdminHeaders } from '../../support/photos.ts';
import { getStaffReport, insertAction, insertReceptionistOf } from '../../support/reports.ts';
import { setNow } from '../../support/stays.ts';

const DAY = '2027-03-01';
const ZEROS = { confirmed: 0, rejected: 0, callsRequested: 0, created: 0 };

describe('GET /admin/reports/staff: the counts', () => {
  it('B-26 AC-1: counts what each receptionist confirmed, rejected, asked a call for and created, in the period only @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const desk = await insertReceptionistOf(db, scene.hotel.id);
    const other = await insertReceptionistOf(db, scene.hotel.id);
    const insertActionOfDesk = (type: BookingEventType, actorId: string, at: string) =>
      insertAction(db, scene, { type, actorId, at });
    await insertActionOfDesk(BookingEventType.Confirmed, desk.id, `${DAY}T09:00:00Z`);
    await insertActionOfDesk(BookingEventType.Confirmed, desk.id, `${DAY}T10:00:00Z`);
    await insertActionOfDesk(BookingEventType.Rejected, desk.id, `${DAY}T11:00:00Z`);
    await insertActionOfDesk(BookingEventType.CallRequested, desk.id, `${DAY}T12:00:00Z`);
    await insertActionOfDesk(BookingEventType.Created, desk.id, `${DAY}T13:00:00Z`);
    await insertActionOfDesk(BookingEventType.Confirmed, desk.id, '2027-02-20T09:00:00Z');
    await insertActionOfDesk(BookingEventType.Rejected, other.id, `${DAY}T09:00:00Z`);

    const response = await getStaffReport(app, admin, {
      from: DAY,
      to: DAY,
      hotelId: scene.hotel.id,
    });

    expect(response.statusCode).toBe(200);
    const report = response.json<StaffReport>();
    expect(report.empty).toBe(false);
    expect(report.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          receptionistId: desk.id,
          email: desk.email,
          confirmed: 2,
          rejected: 1,
          callsRequested: 1,
          created: 1,
        }),
        expect.objectContaining({ receptionistId: other.id, ...ZEROS, rejected: 1 }),
      ])
    );
    expect(report.items).toHaveLength(2);
  });

  it('B-26 AC-1: a booking cancelled after its confirmation still counts as confirmed, and a customer is no row @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const desk = await insertReceptionistOf(db, scene.hotel.id);
    await insertAction(db, scene, {
      type: BookingEventType.Confirmed,
      actorId: desk.id,
      at: `${DAY}T09:00:00Z`,
    });
    await insertAction(db, scene, {
      type: BookingEventType.Cancelled,
      actorId: desk.id,
      at: `${DAY}T10:00:00Z`,
    });
    await insertAction(db, scene, {
      type: BookingEventType.Created,
      actorId: scene.customer.id,
      at: `${DAY}T10:00:00Z`,
    });

    const report = (
      await getStaffReport(app, admin, { from: DAY, to: DAY, hotelId: scene.hotel.id })
    ).json<StaffReport>();

    expect(report.items.map(item => [item.receptionistId, item.confirmed])).toEqual([[desk.id, 1]]);
  });

  it('B-26 AC-1: a day is the day in the hotel zone, and one hotel filters the actions to its own @BKG-INV-004', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const elsewhere = await insertHotel(db);
    const desk = await insertReceptionistOf(db, scene.hotel.id);
    // 23:30 UTC on the last of February is 01:30 of the 1st in Kyiv (UTC+2).
    await insertAction(db, scene, {
      type: BookingEventType.Confirmed,
      actorId: desk.id,
      at: '2027-02-28T23:30:00Z',
    });
    await insertAction(
      db,
      { ...scene, hotel: elsewhere },
      { type: BookingEventType.Confirmed, actorId: desk.id, at: `${DAY}T09:00:00Z` }
    );

    const onTheDay = await getStaffReport(app, admin, {
      from: DAY,
      to: DAY,
      hotelId: scene.hotel.id,
    });
    const dayBefore = await getStaffReport(app, admin, {
      from: '2027-02-28',
      to: '2027-02-28',
      hotelId: scene.hotel.id,
    });

    expect(onTheDay.json<StaffReport>().items[0]?.confirmed).toBe(1);
    expect(dayBefore.json<StaffReport>().items[0]?.confirmed).toBe(0);
  });

  it('B-26 AC-1: an archived receptionist is listed only with an action in the period @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const idle = await insertReceptionistOf(db, scene.hotel.id, { status: UserStatus.Archived });
    const busy = await insertReceptionistOf(db, scene.hotel.id, { status: UserStatus.Archived });
    await insertAction(db, scene, {
      type: BookingEventType.Rejected,
      actorId: busy.id,
      at: `${DAY}T09:00:00Z`,
    });

    const report = (
      await getStaffReport(app, admin, { from: DAY, to: DAY, hotelId: scene.hotel.id })
    ).json<StaffReport>();

    const listed = report.items.map(item => item.receptionistId);
    expect(listed).toContain(busy.id);
    expect(listed).not.toContain(idle.id);
  });

  it('B-26 AC-1: without a hotel every receptionist who is not archived is listed, with the actions at any hotel @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const desk = await insertReceptionistOf(db, scene.hotel.id);
    const unassigned = await insertUser(db, { role: Role.Receptionist });
    await insertAction(db, scene, {
      type: BookingEventType.CallRequested,
      actorId: desk.id,
      at: `${DAY}T09:00:00Z`,
    });

    const report = (await getStaffReport(app, admin, { from: DAY, to: DAY })).json<StaffReport>();

    const byId = new Map(report.items.map(item => [item.receptionistId, item]));
    expect(byId.get(desk.id)?.callsRequested).toBe(1);
    expect(byId.get(unassigned.id)).toMatchObject(ZEROS);
  });
});

describe('GET /admin/reports/staff: the period', () => {
  it('B-26 AC-4: a period that ends after today in the hotel zone is a 422 at `to` @BKG-INV-004', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const hotel = await insertHotel(db, { time_zone: 'Europe/Kyiv' });
    // 23:30 UTC on the 1st: the 2nd in Kyiv, still the 1st in Samoa (UTC-11).
    await setNow(app, `${DAY}T23:30:00Z`);
    const samoa = await insertHotel(db, { time_zone: 'Pacific/Pago_Pago' });

    const kyiv = await getStaffReport(app, admin, {
      from: DAY,
      to: '2027-03-02',
      hotelId: hotel.id,
    });
    const late = await getStaffReport(app, admin, {
      from: DAY,
      to: '2027-03-02',
      hotelId: samoa.id,
    });
    const all = await getStaffReport(app, admin, { from: DAY, to: '2027-03-02' });

    expect(kyiv.statusCode).toBe(200);
    expect(late.statusCode).toBe(422);
    expect(readProblemFields(late)).toContain('to');
    expect(readProblem(late).rule).toBe(RuleId.BkgRpt001);
    expect(all.statusCode).toBe(422);
  });

  it('B-26 AC-4: a period that ends before it starts is a 422 at `to`; an unknown hotel is a 404 @BKG-RPT-001', async () => {
    const app = await testApp();
    const admin = await createAdminHeaders(app);

    const backwards = await getStaffReport(app, admin, { from: DAY, to: '2027-02-28' });
    const unknown = await getStaffReport(app, admin, {
      from: DAY,
      to: DAY,
      hotelId: randomUUID(),
    });
    const malformed = await getStaffReport(app, admin, { from: DAY, to: DAY, hotelId: 'nobody' });
    const notADate = await getStaffReport(app, admin, { from: '2027-02-30', to: DAY });

    expect(backwards.statusCode).toBe(422);
    expect(readProblemFields(backwards)).toContain('to');
    expect(unknown.statusCode).toBe(404);
    expect(malformed.statusCode).toBe(404);
    expect(notADate.statusCode).toBe(422);
    expect(readProblemFields(notADate)).toContain('from');
  });
});

describe('GET /admin/reports/staff: empty and access', () => {
  it('B-26 AC-5: with no action in the period `empty` is true even with rows of zeros, and false with one @BKG-RPT-001', async () => {
    const app = await testApp();
    const db = openTestDb();
    const admin = await createAdminHeaders(app);
    const scene = await insertScene(db);
    const desk = await insertReceptionistOf(db, scene.hotel.id);
    const query = { from: DAY, to: DAY, hotelId: scene.hotel.id };

    const quiet = (await getStaffReport(app, admin, query)).json<StaffReport>();
    await insertAction(db, scene, {
      type: BookingEventType.Confirmed,
      actorId: desk.id,
      at: `${DAY}T09:00:00Z`,
    });
    const busy = (await getStaffReport(app, admin, query)).json<StaffReport>();

    expect(quiet).toEqual({
      items: [expect.objectContaining({ receptionistId: desk.id })],
      empty: true,
    });
    expect(busy.empty).toBe(false);
  });

  it('B-26 AC-6: without a session the report is 401, for a customer or a receptionist 403 @BKG-AUTH-001', async () => {
    const app = await testApp();
    const query = { from: DAY, to: DAY };
    const customer = await createSignedInUser(app, Role.Customer);
    const receptionist = await createSignedInUser(app, Role.Receptionist);

    const anonymous = await getStaffReport(app, {}, query);
    const asCustomer = await getStaffReport(app, bearer(customer.session), query);
    const asReceptionist = await getStaffReport(app, bearer(receptionist.session), query);

    expect([anonymous.statusCode, asCustomer.statusCode, asReceptionist.statusCode]).toEqual([
      401, 403, 403,
    ]);
  });
});
