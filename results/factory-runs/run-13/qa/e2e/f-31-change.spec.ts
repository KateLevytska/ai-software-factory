import { expect, test } from '../support/fixtures/reception.ts';
import { DeskChangePage } from './desk-change.page.ts';
import { createBrowserSession } from '../support/browser-session.ts';
import { buildStay } from '../support/dates.ts';
import { expectDeskBooking, createVisitorStay, createStayOfNewCustomer } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { HttpStatus } from '../support/http.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import {
  DESK_CHANGE_TEXT,
  buildChangeLead,
  buildStayRange,
  buildStepSummary,
  buildTakenTitle,
} from '../support/desk-change-texts.ts';
import {
  CHANGE_FROM_TODAY,
  CHANGE_MOVED_FROM_TODAY,
  CHANGE_NIGHTS,
  createChangeableStay,
  sendDeskCancel,
} from '../support/desk-change.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { recordApiRequests } from '../support/network.ts';
import { buildStayHeading, readStateWord } from '../support/reception-texts.ts';
import { AppRoute } from '../support/routes.ts';

test.beforeEach(async ({ page, frontDesk }) => {
  await createBrowserSession(page, frontDesk.session);
});

const WINDOW_DAYS = PRODUCT_CONFIG.domain.stay.windowDays;

const WINDOW_EDGES = [
  { name: 'offers the last day of the booking window', fromToday: WINDOW_DAYS, offered: true },
  {
    name: 'does not offer the day after the booking window',
    fromToday: WINDOW_DAYS + 1,
    offered: false,
  },
];

const KEPT_STATES = [
  { state: 'CONFIRMED', status: StoredStatus.Confirmed },
  { state: 'NEEDS_CALL', status: StoredStatus.NeedsCall },
];

test('F-31 AC-2: the form opens filled with the booking’s guests, dates and room', async ({
  api,
  made,
  admin,
  frontDesk,
  reception,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  await reception.open();
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  const guest = `${stay.firstName} ${stay.lastName}`;
  await expect(
    change.locateText(
      buildChangeLead(guest, frontDesk.hotel.name, buildStayRange(stay.checkIn, stay.checkOut))
    )
  ).toBeVisible();
  await expect(change.locateText(buildStepSummary(1, stay.checkIn, stay.checkOut))).toBeVisible();
  await expect(change.locateText(frontDesk.room.name)).toBeVisible();
});

test('F-31 AC-2: the hotel is fixed: named with «Закріплено» and without a way to change it @BKG-DESK-001', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await expect(change.locateStep(DESK_CHANGE_TEXT.hotelStep)).toBeVisible();
  await expect(change.locateText(frontDesk.hotel.name)).toBeVisible();
  await expect(change.pinnedHotel).toBeVisible();
  await expect(change.changeDatesButton()).toBeVisible();
  await expect(change.changeHotelButton).toHaveCount(0);
});

test('F-31 AC-2: the form shows the stay in the hotel’s own time zone @BKG-INV-004', async ({
  openZonedReception,
  page,
}) => {
  const zoned = await openZonedReception('Pacific/Kiritimati');
  await zoned.reception.open();
  const change = new DeskChangePage(page);
  await change.openFromCard(zoned.reception.locateCard(zoned.lastName));
  await expect(change.locateText(buildStepSummary(1, zoned.checkIn, zoned.checkOut))).toBeVisible();
});

for (const row of KEPT_STATES) {
  test(`F-31 AC-2: after the confirmed question a ${row.state} card shows the new room and the same state @BKG-LC-001 @BKG-DESK-001`, async ({
    api,
    made,
    admin,
    frontDesk,
    reception,
    page,
  }) => {
    const stay = await createChangeableStay({ api, made, admin }, frontDesk, row.status);
    await reception.open();
    const change = new DeskChangePage(page);
    await change.openFromCard(reception.locateCard(stay.lastName));
    await change.openRooms();
    await change.chooseRoom(stay.otherRoom.name);
    await change.saveAndConfirm();

    await expect(page).toHaveURL(new RegExp(`${AppRoute.Reception}$`));
    await expect(page.getByText(JOURNEY_TEXT.changedToast, { exact: true })).toBeVisible();
    const moved = reception.locateCard(stay.lastName);
    await expect(moved.getByText(stay.otherRoom.name)).toBeVisible();
    await expect(moved.getByText(frontDesk.room.name)).toHaveCount(0);
    await expect(moved.getByText(readStateWord(row.state), { exact: true })).toBeVisible();
    const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
    expect(stored.room.id).toBe(stay.otherRoom.id);
    expect(stored.status).toBe(row.state);
    expect(stored.hotel.id).toBe(frontDesk.hotel.id);
  });
}

test('F-31 AC-2: after the confirmed question a booking moved to other dates shows them on its card @BKG-LC-002', async ({
  api,
  made,
  admin,
  frontDesk,
  reception,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const moved = buildStay({
    timeZone: frontDesk.hotel.timeZone,
    fromToday: CHANGE_MOVED_FROM_TODAY,
    nights: CHANGE_NIGHTS,
  });
  await reception.open();
  const change = new DeskChangePage(page);
  await change.openFromCard(reception.locateCard(stay.lastName));
  await change.chooseStay(moved.checkIn, moved.checkOut);
  await change.chooseRoom(frontDesk.room.name);
  await change.saveAndConfirm();

  await expect(page.getByText(JOURNEY_TEXT.changedToast, { exact: true })).toBeVisible();
  const card = reception.locateCard(stay.lastName);
  await expect(
    card.getByRole('heading', {
      level: 3,
      name: buildStayHeading(moved.checkIn, moved.checkOut, CHANGE_NIGHTS),
    })
  ).toBeVisible();
  const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
  expect([stored.checkIn, stored.checkOut]).toEqual([moved.checkIn, moved.checkOut]);
  expect(stored.status).toBe('CONFIRMED');
});

test('F-31 AC-2: the question says the state does not change and «Скасувати» sends nothing', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await change.openRooms();
  await change.chooseRoom(stay.otherRoom.name);
  await expect(change.locateText(DESK_CHANGE_TEXT.notice)).toBeVisible();
  const requests = recordApiRequests(page);
  await change.save.click();
  await expect(change.question).toBeVisible();
  await change.question.getByRole('button', { name: JOURNEY_TEXT.cancel, exact: true }).click();
  await expect(change.question).toBeHidden();
  await expect(change.heading).toBeVisible();
  expect(requests.filter(request => request.method === 'PUT')).toEqual([]);
  const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
  expect(stored.room.id).toBe(frontDesk.room.id);
});

test('F-31 AC-2: «Назад» leaves the form to the front desk and keeps the booking as it was', async ({
  api,
  made,
  admin,
  frontDesk,
  reception,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await change.openRooms();
  await change.chooseRoom(stay.otherRoom.name);
  await change.back.click();
  await expect(page).toHaveURL(new RegExp(`${AppRoute.Reception}$`));
  await expect(reception.locateCard(stay.lastName).getByText(frontDesk.room.name)).toBeVisible();
  const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
  expect(stored.room.id).toBe(frontDesk.room.id);
});

test('F-31 AC-3: a room taken meanwhile shows a message and offers the rooms again @BKG-INV-001', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await change.openRooms();
  await expect(change.locateRoomChoice(stay.otherRoom.name)).toBeVisible();
  await createVisitorStay(api, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: CHANGE_FROM_TODAY,
    nights: CHANGE_NIGHTS,
    roomId: stay.otherRoom.id,
  });
  await change.chooseRoom(stay.otherRoom.name);
  await change.saveAndConfirm();

  await expect(change.locateText(buildTakenTitle(stay.otherRoom.name))).toBeVisible();
  await expect(change.locateRoomChoice(frontDesk.room.name)).toBeVisible();
  await expect(change.locateRoomChoice(stay.otherRoom.name)).toHaveCount(0);
  await expect(page).toHaveURL(/\/change$/);
  const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
  expect(stored.room.id).toBe(frontDesk.room.id);
});

test('F-31 AC-3: more guests than any room holds shows that nothing is available @BKG-INV-002', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await change.changeDatesButton().click();
  await change.addGuest();
  await change.addGuest();
  await expect(change.locateText(DESK_CHANGE_TEXT.noRooms)).toBeVisible();
  await expect(change.roomCards).toHaveCount(0);
});

test('F-31 AC-3: a booking whose window has closed shows the reason instead of the form @BKG-LC-002', async ({
  api,
  made,
  frontDesk,
  page,
}) => {
  const started = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Confirmed,
    fromToday: -1,
    nights: 3,
  });
  await page.goto(`${AppRoute.Reception}/bookings/${started.id}/change`);
  const change = new DeskChangePage(page);
  await expect(change.closed).toBeVisible();
  await expect(change.closed.getByText(DESK_CHANGE_TEXT.closedHint)).toBeVisible();
  await expect(change.closed.getByRole('link', { name: DESK_CHANGE_TEXT.back })).toHaveAttribute(
    'href',
    AppRoute.Reception
  );
  await expect(change.changeRoomButton).toHaveCount(0);
});

test('F-31 AC-3: a booking cancelled while the form is open answers 409 and the page says it can no longer be changed @BKG-LC-002', async ({
  api,
  made,
  admin,
  frontDesk,
  page,
}) => {
  const stay = await createChangeableStay({ api, made, admin }, frontDesk);
  const change = new DeskChangePage(page);
  await change.open(stay.id);
  await change.openRooms();
  await change.chooseRoom(stay.otherRoom.name);
  const cancelled = await sendDeskCancel(api, { token: frontDesk.token, bookingId: stay.id });
  expect(cancelled.status()).toBe(HttpStatus.Ok);
  await change.saveAndConfirm();

  await expect(change.closed).toBeVisible();
  await expect(change.closed.getByText(DESK_CHANGE_TEXT.closedHint)).toBeVisible();
  await expect(change.changeRoomButton).toHaveCount(0);
  const stored = await expectDeskBooking(api, frontDesk.token, stay.id);
  expect(stored.status).toBe('CANCELLED');
  expect(stored.room.id).toBe(frontDesk.room.id);
});

for (const row of WINDOW_EDGES) {
  test(`F-31 AC-3: the calendar of the form ${row.name} @BKG-INV-003`, async ({
    api,
    made,
    admin,
    frontDesk,
    page,
  }) => {
    const stay = await createChangeableStay({ api, made, admin }, frontDesk);
    const change = new DeskChangePage(page);
    await change.open(stay.id);
    const panel = await change.openCalendar();
    const day = buildStay({
      timeZone: frontDesk.hotel.timeZone,
      fromToday: row.fromToday,
      nights: 1,
    }).checkIn;
    const cell = await change.locateDay(panel, day);
    await (row.offered ? expect(cell).toBeEnabled() : expect(cell).toBeDisabled());
  });
}
