import { buildAuthHeader } from '../support/accounts.ts';
import { createBooking } from '../support/bookings.ts';
import { buildStay } from '../support/dates.ts';
import { expect, test } from '../support/fixtures.ts';
import { readProblem } from '../support/problem.ts';
import { RuleId } from '../support/rule-id.ts';

// The review of a completed stay needs the product's clock past check-out; moving it would move
// every suite running at once, so the completed case is proved by the backend's own tests
// (backend/test/features/bookings/reviews.test.ts, B-07 AC-1 … AC-4).

test('B-07 AC-1: a stay not yet completed cannot be reviewed @BKG-REV-001', async ({
  api,
  customer,
  room,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 10, nights: 2 }),
  });
  const response = await api.post(`bookings/${booking.id}/review`, {
    headers: buildAuthHeader(customer),
    data: { rating: 5, comment: 'Чудово' },
  });
  expect(response.status()).toBe(409);
  expect((await readProblem(response)).rule).toBe(RuleId.BkgRev001);
});

test('B-07 AC-3: stars outside the rating scale are refused @BKG-REV-001', async ({
  api,
  customer,
  room,
}) => {
  const booking = await createBooking(api, customer, {
    roomId: room.id,
    stay: buildStay({ fromToday: 10, nights: 2 }),
  });
  const response = await api.post(`bookings/${booking.id}/review`, {
    headers: buildAuthHeader(customer),
    data: { rating: 0 },
  });
  expect(response.status()).toBe(422);
  expect((await readProblem(response)).errors?.map(error => error.field)).toEqual(['rating']);
});
