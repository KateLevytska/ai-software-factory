import { mergeTests } from '@playwright/test';
import { EASTERN_ZONE } from '../support/bookings.ts';
import {
  buildInstantBeforeCheckIn,
  CHANGE_WINDOW_SECONDS,
  createCustomerStay,
  createFrontDesk,
  DESK_STATE_STAYS,
  DeskAction,
  expectDeskBooking,
  fetchDeskBooking,
  fetchDeskList,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { expect } from '../support/fixtures.ts';
import { test as clockFixture } from '../support/fixtures/clock.ts';
import { test as deskFixture } from '../support/fixtures/desk.ts';
import { HttpStatus } from '../support/http.ts';

const test = mergeTests(deskFixture, clockFixture);

const DESK_WINDOW_MARGIN_SECONDS = 60;
const NEAR_STAY_START_DAY = 5;
const NEAR_STAY_NIGHTS = 2;

test.describe.configure({ timeout: 30_000 });

/** What the desk offers on a booking of each state it shows, far from the change window. */
const ACTIONS_BY_STATE: Record<string, DeskAction[]> = {
  REQUESTED: [DeskAction.Confirm, DeskAction.RequestCall, DeskAction.Reject],
  NEEDS_CALL: [DeskAction.Confirm, DeskAction.Reject, DeskAction.Change, DeskAction.Cancel],
  CONFIRMED: [DeskAction.Change, DeskAction.Cancel],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
  IN_PROGRESS: [],
};

/** A booking that may be changed, a minute inside and a minute before the closing of the window. */
const DESK_WINDOW_ROWS = [
  {
    status: StoredStatus.Confirmed,
    shown: 'CONFIRMED',
    secondsBefore: CHANGE_WINDOW_SECONDS - DESK_WINDOW_MARGIN_SECONDS,
    where: 'a minute inside the window',
    offered: [],
  },
  {
    status: StoredStatus.Confirmed,
    shown: 'CONFIRMED',
    secondsBefore: CHANGE_WINDOW_SECONDS + DESK_WINDOW_MARGIN_SECONDS,
    where: 'a minute before the window closes',
    offered: [DeskAction.Change, DeskAction.Cancel],
  },
  {
    status: StoredStatus.NeedsCall,
    shown: 'NEEDS_CALL',
    secondsBefore: CHANGE_WINDOW_SECONDS - DESK_WINDOW_MARGIN_SECONDS,
    where: 'a minute inside the window',
    offered: [DeskAction.Confirm, DeskAction.Reject],
  },
  {
    status: StoredStatus.NeedsCall,
    shown: 'NEEDS_CALL',
    secondsBefore: CHANGE_WINDOW_SECONDS + DESK_WINDOW_MARGIN_SECONDS,
    where: 'a minute before the window closes',
    offered: [DeskAction.Confirm, DeskAction.Reject, DeskAction.Change, DeskAction.Cancel],
  },
];

for (const stay of DESK_STATE_STAYS)
  test(`B-18 AC-4: a ${stay.state} booking is shown as ${stay.state}`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const id = await createCustomerStay(api, frontDesk, { ...stay, customerId: customer.user.id });

    const listed = await fetchDeskList(api, frontDesk.token);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.page.items[0]).toMatchObject({ id, status: stay.state });
  });

for (const stay of DESK_STATE_STAYS)
  test(`B-18 AC-5: the desk offers ${ACTIONS_BY_STATE[stay.state]!.join(', ') || 'no action'} on a ${stay.state} booking @BKG-LC-001`, async ({
    api,
    customer,
    frontDesk,
  }) => {
    const id = await createCustomerStay(api, frontDesk, { ...stay, customerId: customer.user.id });
    const expected = [...ACTIONS_BY_STATE[stay.state]!].sort();

    const listed = await fetchDeskList(api, frontDesk.token);
    const read = await fetchDeskBooking(api, frontDesk.token, id);

    expect(listed.response.status()).toBe(HttpStatus.Ok);
    expect(listed.ids).toEqual([id]);
    expect([...listed.page.items[0]!.actions].sort()).toEqual(expected);
    expect(read.response.status()).toBe(HttpStatus.Ok);
    expect([...read.booking!.actions].sort()).toEqual(expected);
  });

for (const row of DESK_WINDOW_ROWS)
  test(`B-18 AC-5: on a ${row.shown} booking ${row.where} the desk offers ${row.offered.join(', ') || 'no action'} @BKG-INV-004 @BKG-LC-001`, async ({
    api,
    admin,
    made,
    customer,
    clock,
  }) => {
    const frontDesk = await createFrontDesk(admin, made, { timeZone: EASTERN_ZONE });
    const id = await createCustomerStay(api, frontDesk, {
      customerId: customer.user.id,
      status: row.status,
      fromToday: NEAR_STAY_START_DAY,
      nights: NEAR_STAY_NIGHTS,
    });
    const checkIn = (await expectDeskBooking(api, frontDesk.token, id)).checkIn;
    await clock.setNow(buildInstantBeforeCheckIn(frontDesk, checkIn, row.secondsBefore));

    const read = await fetchDeskBooking(api, frontDesk.token, id);

    expect(read.response.status()).toBe(HttpStatus.Ok);
    expect(read.booking!.status).toBe(row.shown);
    expect([...read.booking!.actions].sort()).toEqual([...row.offered].sort());
  });
