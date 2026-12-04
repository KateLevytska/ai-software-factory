import { mergeTests } from '@playwright/test';
import {
  buildChangeBody,
  EASTERN_ZONE_OFFSET,
  expectBookingUntouched,
  MOVED_FROM_TODAY,
  sendBookingCancel,
  sendBookingChange,
} from '../support/booking-change.ts';
import { createStoredStay, createZonedStay, type ZonedStay } from '../support/booking-list.ts';
import {
  buildBookingBody,
  buildHotelStay,
  EASTERN_ZONE,
  readBooking,
  readBookingBody,
  type BookingBody,
} from '../support/bookings.ts';
import { buildInstantAfterSeconds, buildLocalInstant } from '../support/dates.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test as changeFixture } from '../support/fixtures/booking-change.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import type { Caller } from '../support/hotels.ts';
import { HttpStatus, readProblem } from '../support/http.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { RuleId } from '../support/rule-id.ts';

const test = mergeTests(changeFixture, clockFixture);

const SECONDS_IN_AN_HOUR = 3600;
const WINDOW_MARGIN_SECONDS = 60;
const WINDOW_SECONDS = PRODUCT_CONFIG.domain.stay.changeWindowHours * SECONDS_IN_AN_HOUR;
const STAY_NIGHTS = 2;
const CHECK_IN_FROM_TODAY = 5;

/** The instant the check-in time of the stay begins on its check-in day in the hotel of the eastern zone. */
function buildStayStartInstant(stay: ZonedStay): string {
  return buildLocalInstant(stay.checkIn, `${stay.checkInTime}:00`, EASTERN_ZONE_OFFSET);
}

test.describe.configure({ timeout: 30_000 });

/** The operations the window and the states guard: a change to other dates, and the cancellation. */
const GUARDED_OPERATIONS = [
  {
    name: 'change',
    send: async (owner: Caller, bookingId: string, body: BookingBody) =>
      sendBookingChange(owner, bookingId, buildChangeBody(body)),
  },
  {
    name: 'cancel',
    send: async (owner: Caller, bookingId: string) => sendBookingCancel(owner, bookingId),
  },
];

/** States in which neither is allowed; each is stored with the dates that give it. */
const UNCHANGEABLE_STATES = [
  { name: 'CANCELLED', status: StoredStatus.Cancelled, fromToday: 30, nights: 2 },
  {
    name: 'REJECTED',
    status: StoredStatus.Rejected,
    fromToday: 30,
    nights: 2,
    rejectionReason: 'Fully booked',
  },
  { name: 'COMPLETED', status: StoredStatus.Confirmed, fromToday: -5, nights: 2 },
  { name: 'IN_PROGRESS', status: StoredStatus.Confirmed, fromToday: -1, nights: 3 },
];

/** States the customer may change from: too close to check-in they are refused all the same. */
const OPEN_STATES = [StoredStatus.Requested, StoredStatus.Confirmed, StoredStatus.NeedsCall];

for (const state of UNCHANGEABLE_STATES) {
  for (const operation of GUARDED_OPERATIONS) {
    test(`B-16 AC-5: a ${state.name} booking cannot be ${operation.name}d: 409 naming BKG-LC-002, nothing changes @BKG-LC-002`, async ({
      api,
      customer,
      owner,
      stayRoom,
    }) => {
      const stored = await createStoredStay(
        api,
        { stayRoom, customerId: customer.user.id },
        {
          status: state.status,
          fromToday: state.fromToday,
          nights: state.nights,
          rejectionReason: state.rejectionReason,
        }
      );
      const before = await readBooking(api, customer.accessToken, stored.id);
      expect(before.status).toBe(state.name);
      const moved = buildHotelStay(stayRoom.hotel, MOVED_FROM_TODAY, STAY_NIGHTS);

      const refused = await operation.send(
        owner,
        stored.id,
        buildBookingBody(stayRoom.room.id, moved)
      );

      expect(refused.status()).toBe(HttpStatus.Conflict);
      expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc002);
      await expectBookingUntouched(api, customer.accessToken, before);
    });
  }
}

for (const status of OPEN_STATES) {
  for (const operation of GUARDED_OPERATIONS) {
    test(`B-16 AC-5: a ${status} booking ${operation.name} a minute inside the window is 409 naming BKG-LC-002, nothing changes @BKG-LC-002`, async ({
      api,
      admin,
      made,
      customer,
      owner,
      clock,
    }) => {
      const near = await createZonedStay(admin, made, {
        customerId: customer.user.id,
        timeZone: EASTERN_ZONE,
        status,
        fromToday: CHECK_IN_FROM_TODAY,
        nights: STAY_NIGHTS,
      });
      const before = await readBooking(api, customer.accessToken, near.id);
      await clock.setNow(
        buildInstantAfterSeconds(
          buildStayStartInstant(near),
          -(WINDOW_SECONDS - WINDOW_MARGIN_SECONDS)
        )
      );
      const moved = buildHotelStay(near.home.hotel, MOVED_FROM_TODAY, STAY_NIGHTS);

      const refused = await operation.send(
        owner,
        near.id,
        buildBookingBody(near.home.room.id, moved)
      );

      expect(refused.status()).toBe(HttpStatus.Conflict);
      expect((await readProblem(refused)).rule).toBe(RuleId.BkgLc002);
      await expectBookingUntouched(api, customer.accessToken, before);
    });
  }
}

/** What each operation leaves a booking as when the window is still open: its state and its dates. */
const OPEN_WINDOW_ROWS = [
  { operation: GUARDED_OPERATIONS[0]!, status: 'REQUESTED', datesAreMoved: true },
  { operation: GUARDED_OPERATIONS[1]!, status: 'CANCELLED', datesAreMoved: false },
];

for (const row of OPEN_WINDOW_ROWS) {
  test(`B-16 AC-5: a ${row.operation.name} a minute before the window closes is accepted and the booking is ${row.status} @BKG-LC-002`, async ({
    admin,
    made,
    customer,
    owner,
    clock,
  }) => {
    const near = await createZonedStay(admin, made, {
      customerId: customer.user.id,
      timeZone: EASTERN_ZONE,
      status: StoredStatus.Confirmed,
      fromToday: CHECK_IN_FROM_TODAY,
      nights: STAY_NIGHTS,
    });
    await clock.setNow(
      buildInstantAfterSeconds(
        buildStayStartInstant(near),
        -(WINDOW_SECONDS + WINDOW_MARGIN_SECONDS)
      )
    );
    const moved = buildHotelStay(near.home.hotel, MOVED_FROM_TODAY, STAY_NIGHTS);

    const response = await row.operation.send(
      owner,
      near.id,
      buildBookingBody(near.home.room.id, moved)
    );

    expect(response.status(), await response.text()).toBe(HttpStatus.Ok);
    const dates = row.datesAreMoved ? moved : { checkIn: near.checkIn, checkOut: near.checkOut };
    expect(await readBookingBody(response)).toMatchObject({
      id: near.id,
      status: row.status,
      ...dates,
    });
  });
}
