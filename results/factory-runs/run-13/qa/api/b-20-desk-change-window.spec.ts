import { mergeTests, type APIRequestContext, type APIResponse } from '@playwright/test';
import { EASTERN_ZONE_OFFSET, WESTERN_ZONE_OFFSET } from '../support/booking-change.ts';
import { buildHotelStay, EASTERN_ZONE, WESTERN_ZONE } from '../support/bookings.ts';
import { buildLocalInstant } from '../support/dates.ts';
import {
  buildDeskChange,
  createConfirmedDeskBooking,
  DESK_MOVED_FROM_TODAY,
  DESK_MOVED_NIGHTS,
  expectDeskUntouched,
  sendDeskCancel,
  sendDeskChange,
} from '../support/desk-change.ts';
import {
  buildInstantBeforeCheckIn,
  CHANGE_WINDOW_SECONDS,
  createCustomerStay,
  createFrontDesk,
  expectDeskBooking,
  type FrontDesk,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import { test as deskFixture } from '../support/fixtures/desk.ts';
import { HttpStatus, listProblemFields, readProblem } from '../support/http.ts';
import { RuleId } from '../support/rule-id.ts';

const test = mergeTests(deskFixture, clockFixture);

test.describe.configure({ timeout: 30_000 });

const CLOSE_MARGIN_SECONDS = 60;
const NEAR_CHECK_IN_FROM_TODAY = 5;
const CLOSE_STAY_NIGHTS = 2;

/** The states a receptionist may change and cancel from: too close to check-in each is refused. */
const DESK_OPEN_STATES = [StoredStatus.Confirmed, StoredStatus.NeedsCall];

/** Who sends a window-guarded operation and about which booking. */
interface WindowCall {
  api: APIRequestContext;
  desk: FrontDesk;
  bookingId: string;
}

/** The two operations the window guards, with the state and the stay each leaves when the window is still open. */
const WINDOW_OPERATIONS = [
  {
    name: 'change',
    send: async (call: WindowCall): Promise<APIResponse> =>
      sendDeskChange(
        call.api,
        { token: call.desk.token, bookingId: call.bookingId },
        buildDeskChange(call.desk, {
          fromToday: DESK_MOVED_FROM_TODAY,
          nights: DESK_MOVED_NIGHTS,
        })
      ),
    statusAfter: (before: string) => before,
  },
  {
    name: 'cancel',
    send: async (call: WindowCall): Promise<APIResponse> =>
      sendDeskCancel(call.api, { token: call.desk.token, bookingId: call.bookingId }),
    statusAfter: () => 'CANCELLED',
  },
];

/** A hotel of the eastern zone, a booking of the customer in it starting NEAR_CHECK_IN_FROM_TODAY days ahead, and the clock moved to `secondsBefore` before its check-in. */
async function createNearBooking(
  fixtures: {
    api: APIRequestContext;
    desk: FrontDesk;
    customerId: string;
    status: StoredStatus;
  },
  moveClock: (instant: string) => Promise<void>,
  secondsBefore: number
) {
  const bookingId = await createCustomerStay(fixtures.api, fixtures.desk, {
    customerId: fixtures.customerId,
    status: fixtures.status,
    fromToday: NEAR_CHECK_IN_FROM_TODAY,
    nights: CLOSE_STAY_NIGHTS,
  });
  const before = await expectDeskBooking(fixtures.api, fixtures.desk.token, bookingId);
  await moveClock(buildInstantBeforeCheckIn(fixtures.desk, before.checkIn, secondsBefore));
  return before;
}

for (const status of DESK_OPEN_STATES)
  for (const operation of WINDOW_OPERATIONS)
    test(`B-20 AC-5: a ${status} booking ${operation.name} a minute inside the window is 409 naming BKG-LC-002, nothing changes @BKG-LC-002`, async ({
      api,
      admin,
      made,
      customer,
      clock,
    }) => {
      const desk = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
      const before = await createNearBooking(
        { api, desk, customerId: customer.user.id, status },
        instant => clock.setNow(instant),
        CHANGE_WINDOW_SECONDS - CLOSE_MARGIN_SECONDS
      );

      const refused = await operation.send({ api, desk, bookingId: before.id });

      expect(refused.status()).toBe(HttpStatus.Conflict);
      expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc002);
      expect(before.status).toBe(status);
      await expectDeskUntouched(api, desk.token, before);
    });

for (const operation of WINDOW_OPERATIONS)
  test(`B-20 AC-5: a ${operation.name} a minute before the window closes is accepted @BKG-LC-002`, async ({
    api,
    admin,
    made,
    customer,
    clock,
  }) => {
    const desk = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
    const before = await createNearBooking(
      { api, desk, customerId: customer.user.id, status: StoredStatus.Confirmed },
      instant => clock.setNow(instant),
      CHANGE_WINDOW_SECONDS + CLOSE_MARGIN_SECONDS
    );

    const response = await operation.send({ api, desk, bookingId: before.id });

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    expect(await response.json()).toMatchObject({
      id: before.id,
      status: operation.statusAfter(before.status),
    });
  });

const LATE_EVENING = '23:30:00';
const EARLY_MORNING = '00:30:00';

test('B-20 AC-2: a change to the own today of a hotel behind UTC is accepted just before its midnight @BKG-INV-004', async ({
  api,
  admin,
  made,
  customer,
  clock,
}) => {
  const desk = await createFrontDesk(admin, made, { timeZone: WESTERN_ZONE });
  const booking = await createConfirmedDeskBooking(api, desk, customer.user.id);
  const today = buildHotelStay(desk.hotel, 0, 1);
  await clock.setNow(buildLocalInstant(today.checkIn, LATE_EVENING, WESTERN_ZONE_OFFSET));

  const response = await sendDeskChange(
    api,
    { token: desk.token, bookingId: booking.id },
    buildDeskChange(desk, { fromToday: 0, nights: 1 })
  );

  expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
  expect(await response.json()).toMatchObject({ ...today });
});

test('B-20 AC-2: a change to yesterday of a hotel ahead of UTC is 422 at checkIn just after its midnight, though UTC still has that day @BKG-INV-004', async ({
  api,
  admin,
  made,
  customer,
  clock,
}) => {
  const desk = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
  const booking = await createConfirmedDeskBooking(api, desk, customer.user.id);
  const yesterday = buildHotelStay(desk.hotel, 0, 1);
  await clock.setNow(buildLocalInstant(yesterday.checkOut, EARLY_MORNING, EASTERN_ZONE_OFFSET));

  const refused = await sendDeskChange(
    api,
    { token: desk.token, bookingId: booking.id },
    buildDeskChange(desk, { fromToday: 0, nights: 1 })
  );

  expect(refused.status()).toBe(HttpStatus.Unprocessable);
  const problem = await readProblem(refused);
  expect(problem.rule).toBe(RuleId.BkgInv003);
  expect(listProblemFields(problem)).toContain('checkIn');
  await expectDeskUntouched(api, desk.token, booking);
});
