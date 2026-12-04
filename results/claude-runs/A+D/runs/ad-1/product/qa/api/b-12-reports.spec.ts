import { readBody } from '../support/body.ts';
import { buildAuthHeader } from '../support/accounts.ts';
import { createBooking } from '../support/bookings.ts';
import { addDays, buildStay, getToday } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { readProblem } from '../support/problem.ts';
import { RuleId } from '../support/rule-id.ts';

test('B-12 AC-1: a hotel’s report counts a booking made in the period @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  hotel,
  room,
}) => {
  await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  const today = getToday();
  const response = await api.get('admin/reports/hotels', {
    headers: buildAuthHeader(admin),
    params: { from: addDays(today, -1), to: today, hotelId: hotel.id },
  });
  expect(response.status()).toBe(200);
  const report = await readBody(response);
  expect(report.empty).toBe(false);
  expect(report.rows).toEqual([
    expect.objectContaining({ hotelId: hotel.id, bookings: 1, nights: 0 }),
  ]);
});

test('B-12 AC-1: a receptionist’s confirmation is counted in the staff report @BKG-RPT-001', async ({
  api,
  admin,
  customer,
  hotel,
  room,
  receptionist,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 20, nights: 2 }),
  });
  await api.post(`desk/bookings/${booking.id}/confirm`, { headers: buildAuthHeader(receptionist) });
  const today = getToday();
  const response = await api.get('admin/reports/staff', {
    headers: buildAuthHeader(admin),
    params: { from: addDays(today, -1), to: addDays(today, 0), hotelId: hotel.id },
  });
  expect(response.status()).toBe(200);
  expect((await readBody(response)).rows).toEqual([
    expect.objectContaining({
      receptionistId: receptionist.id,
      confirmed: 1,
      rejected: 0,
      callRequested: 0,
      createdForGuests: 0,
    }),
  ]);
});

test('B-12 AC-2: a period with nothing in it is empty @BKG-RPT-001', async ({
  api,
  admin,
  hotel,
}) => {
  const today = getToday();
  const response = await api.get('admin/reports/hotels', {
    headers: buildAuthHeader(admin),
    params: { from: addDays(today, -1), to: today, hotelId: hotel.id },
  });
  expect(response.status()).toBe(200);
  expect(await readBody(response)).toMatchObject({ empty: true });
});

test('B-12 AC-3: a period ending after today is refused @BKG-RPT-001', async ({ api, admin }) => {
  const today = getToday();
  const response = await api.get('admin/reports/hotels', {
    headers: buildAuthHeader(admin),
    params: { from: today, to: addDays(today, 2) },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgRpt001);
});

test('B-12 AC-3: a receptionist cannot build reports @BKG-RPT-001', async ({
  api,
  receptionist,
}) => {
  const today = getToday();
  const response = await api.get('admin/reports/staff', {
    headers: buildAuthHeader(receptionist),
    params: { from: addDays(today, -1), to: today },
  });
  expect(response.status()).toBe(403);
  expect((await readProblem(response)).status).toBe(403);
});
