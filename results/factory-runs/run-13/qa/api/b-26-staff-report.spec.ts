import { createFrontDesk } from '../support/desk.ts';
import { EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { expect } from '../support/fixtures.ts';
import { test } from '../support/fixtures/desk.ts';
import { HttpStatus } from '../support/http.ts';
import {
  buildReportPeriod,
  changeReceptionistToArchived,
  createDeskWork,
  expectStaffReport,
  findStaffRow,
  readStaffReport,
  readStaffRow,
  sendStaffReport,
  type DeskWork,
} from '../support/reports.ts';

interface WorkRow {
  name: string;
  work: DeskWork;
  expected: { confirmed: number; rejected: number; callsRequested: number; created: number };
}

const WORK_ROWS: WorkRow[] = [
  {
    name: 'two confirmed bookings are counted as two confirmed',
    work: { confirmed: 2 },
    expected: { confirmed: 2, rejected: 0, callsRequested: 0, created: 0 },
  },
  {
    name: 'two rejected bookings are counted as two rejected',
    work: { rejected: 2 },
    expected: { confirmed: 0, rejected: 2, callsRequested: 0, created: 0 },
  },
  {
    name: 'two bookings asked to call are counted as two calls requested',
    work: { calls: 2 },
    expected: { confirmed: 0, rejected: 0, callsRequested: 2, created: 0 },
  },
  {
    name: 'two bookings created for visitors are counted as two created',
    work: { created: 2 },
    expected: { confirmed: 0, rejected: 0, callsRequested: 0, created: 2 },
  },
  {
    name: 'a booking cancelled after its confirmation counts as confirmed',
    work: { cancelledAfterConfirm: 1 },
    expected: { confirmed: 1, rejected: 0, callsRequested: 0, created: 0 },
  },
  {
    name: 'every kind of work is counted in its own column',
    work: { confirmed: 2, rejected: 1, calls: 1, created: 2 },
    expected: { confirmed: 2, rejected: 1, callsRequested: 1, created: 2 },
  },
];

for (const row of WORK_ROWS) {
  test(`B-26 AC-1: ${row.name} @BKG-RPT-001`, async ({ api, admin, customer, frontDesk }) => {
    await createDeskWork(api, frontDesk, { customerId: customer.user.id, ...row.work });

    const response = await sendStaffReport(admin, {
      ...buildReportPeriod(frontDesk.hotel.timeZone, 0, 0),
      hotelId: frontDesk.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    const report = await readStaffReport(response);
    expect(readStaffRow(report, frontDesk.lastName)).toMatchObject({
      firstName: frontDesk.firstName,
      lastName: frontDesk.lastName,
      ...row.expected,
    });
    expect(report.empty).toBe(false);
  });
}

test('B-26 AC-1: for all hotels the receptionist has the same counts @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1, rejected: 2 });

  const response = await sendStaffReport(admin, buildReportPeriod(frontDesk.hotel.timeZone, 0, 0));

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(readStaffRow(await readStaffReport(response), frontDesk.lastName)).toMatchObject({
    confirmed: 1,
    rejected: 2,
    callsRequested: 0,
    created: 0,
  });
});

test('B-26 AC-1: each receptionist is counted only for their own actions @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
  otherDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1 });
  await createDeskWork(api, otherDesk, { customerId: customer.user.id, rejected: 1 });

  const response = await sendStaffReport(admin, buildReportPeriod(frontDesk.hotel.timeZone, 0, 0));

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readStaffReport(response);
  expect(readStaffRow(report, frontDesk.lastName)).toMatchObject({ confirmed: 1, rejected: 0 });
  expect(readStaffRow(report, otherDesk.lastName)).toMatchObject({ confirmed: 0, rejected: 1 });
});

test('B-26 AC-1: with a hotel the actions on the bookings of another hotel do not count @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
  otherDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1 });

  const response = await sendStaffReport(admin, {
    ...buildReportPeriod(frontDesk.hotel.timeZone, 0, 0),
    hotelId: otherDesk.hotel.id,
  });

  expect(response.status()).toBe(HttpStatus.Ok);
  const report = await readStaffReport(response);
  expect(findStaffRow(report, frontDesk.lastName)?.confirmed ?? 0).toBe(0);
  expect(readStaffRow(report, otherDesk.lastName).confirmed).toBe(0);
});

test('B-26 AC-1: an archived receptionist with an action in the period is listed with it @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1 });
  const period = buildReportPeriod(frontDesk.hotel.timeZone, 0, 0);
  const before = readStaffRow(await expectStaffReport(admin, period), frontDesk.lastName);
  await changeReceptionistToArchived(admin, before.receptionistId);

  const response = await sendStaffReport(admin, period);

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(readStaffRow(await readStaffReport(response), frontDesk.lastName)).toMatchObject({
    receptionistId: before.receptionistId,
    confirmed: 1,
  });
});

test('B-26 AC-1: an archived receptionist without an action in the period is not listed @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  frontDesk,
}) => {
  await createDeskWork(api, frontDesk, { customerId: customer.user.id, confirmed: 1 });
  const today = buildReportPeriod(frontDesk.hotel.timeZone, 0, 0);
  const before = readStaffRow(await expectStaffReport(admin, today), frontDesk.lastName);
  await changeReceptionistToArchived(admin, before.receptionistId);

  const response = await sendStaffReport(
    admin,
    buildReportPeriod(frontDesk.hotel.timeZone, -5, -3)
  );

  expect(response.status()).toBe(HttpStatus.Ok);
  expect(findStaffRow(await readStaffReport(response), frontDesk.lastName)).toBeUndefined();
});

for (const zone of [EASTERN_ZONE, WESTERN_ZONE]) {
  test(`B-26 AC-1: an action of now is counted on the day of the hotel's zone ${zone} @BKG-INV-004`, async ({
    api,
    admin,
    customer,
    made,
  }) => {
    const desk = await createFrontDesk(admin, made, { timeZone: zone });
    await createDeskWork(api, desk, { customerId: customer.user.id, confirmed: 1 });

    const response = await sendStaffReport(admin, {
      ...buildReportPeriod(zone, 0, 0),
      hotelId: desk.hotel.id,
    });
    const yesterday = await expectStaffReport(admin, {
      ...buildReportPeriod(zone, -1, -1),
      hotelId: desk.hotel.id,
    });

    expect(response.status()).toBe(HttpStatus.Ok);
    expect(readStaffRow(await readStaffReport(response), desk.lastName).confirmed).toBe(1);
    expect(readStaffRow(yesterday, desk.lastName).confirmed).toBe(0);
  });
}
