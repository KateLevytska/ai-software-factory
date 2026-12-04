import { expect, test } from '../support/fixtures/reception.ts';
import {
  buildConfirmedStay,
  RECEPTION_FAR_DAY,
  RECEPTION_FAR_FUTURE_DAY,
  RECEPTION_NEAR_DAY,
  RECEPTION_ONE_NIGHT,
  RECEPTION_PAST_DAY,
  RECEPTION_PHONE,
} from '../support/reception-data.ts';
import { addDays, readTodayIn } from '../support/dates.ts';
import { buildDeskPeriod, createStayOfNewCustomer } from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { buildBookingsCount, buildPeriodCount, readStateWord } from '../support/reception-texts.ts';

test('F-29 AC-2: at first no period is chosen and every booking is listed, the past ones too', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const past = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_PAST_DAY)
  );
  const future = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_FAR_FUTURE_DAY)
  );
  await reception.open();
  await expect(reception.period).toHaveValue('');
  await expect(reception.count).toHaveText(buildBookingsCount(2));
  await expect(reception.locateCard(past.lastName)).toHaveCount(1);
  await expect(reception.locateCard(future.lastName)).toHaveCount(1);
  expect(reception.readQuery().has('from')).toBe(false);
  expect(reception.readQuery().has('to')).toBe(false);
});

test('F-29 AC-2: a chosen period narrows the list to the stays that overlap it and is in the URL', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const near = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  const far = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_FAR_DAY)
  );
  const period = buildDeskPeriod(frontDesk, RECEPTION_NEAR_DAY - 1, RECEPTION_NEAR_DAY + 1);
  await reception.open();
  await reception.choosePeriod(period.from, period.to);
  await reception.submitSearch();
  await expect(reception.locateCard(near.lastName)).toHaveCount(1);
  await expect(reception.locateCard(far.lastName)).toHaveCount(0);
  await expect(reception.count).toHaveText(buildPeriodCount(1, period.from, period.to));
  expect(reception.readQuery().get('from')).toBe(period.from);
  expect(reception.readQuery().get('to')).toBe(period.to);
});

test("F-29 AC-2: a period is read in the hotel's days: a stay ending on its first day is out, one starting on its last day is in @BKG-DESK-001", async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const today = readTodayIn(frontDesk.hotel.timeZone);
  const tomorrow = addDays(today, RECEPTION_ONE_NIGHT);
  const visit = { api, made };
  const ended = await createStayOfNewCustomer(
    visit,
    frontDesk,
    buildConfirmedStay(-RECEPTION_ONE_NIGHT)
  );
  const staying = await createStayOfNewCustomer(visit, frontDesk, buildConfirmedStay(0));
  const startsOnLastDay = await createStayOfNewCustomer(
    visit,
    frontDesk,
    buildConfirmedStay(RECEPTION_ONE_NIGHT)
  );
  const later = await createStayOfNewCustomer(
    visit,
    frontDesk,
    buildConfirmedStay(RECEPTION_ONE_NIGHT + 1)
  );
  await reception.open(new URLSearchParams({ from: today, to: tomorrow }));
  await expect(reception.cards).toHaveCount(2);
  await expect(reception.locateCard(staying.lastName)).toHaveCount(1);
  await expect(reception.locateCard(startsOnLastDay.lastName)).toHaveCount(1);
  await expect(reception.locateCard(ended.lastName)).toHaveCount(0);
  await expect(reception.locateCard(later.lastName)).toHaveCount(0);
});

test('F-29 AC-2: the room narrows the list and is in the URL', async ({
  api,
  made,
  admin,
  frontDesk,
  reception,
}) => {
  const other = await createRoom(admin, frontDesk.hotel.id);
  const inFirst = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  const inOther = await createStayOfNewCustomer({ api, made }, frontDesk, {
    ...buildConfirmedStay(RECEPTION_NEAR_DAY),
    roomId: other.id,
  });
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(2));
  await reception.chooseRoom(other.name);
  await reception.submitSearch();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.locateCard(inOther.lastName)).toHaveCount(1);
  await expect(reception.locateCard(inFirst.lastName)).toHaveCount(0);
  expect(reception.readQuery().get('roomId')).toBe(other.id);
});

test('F-29 AC-2: the chosen states narrow the list and are in the URL', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const requested = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Requested,
    fromToday: RECEPTION_NEAR_DAY,
    nights: RECEPTION_ONE_NIGHT,
  });
  const needsCall = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.NeedsCall,
    fromToday: RECEPTION_NEAR_DAY + 2,
    nights: RECEPTION_ONE_NIGHT,
  });
  const cancelled = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Cancelled,
    fromToday: RECEPTION_NEAR_DAY + 4,
    nights: RECEPTION_ONE_NIGHT,
  });
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(3));
  await reception.chooseStates([readStateWord('REQUESTED'), readStateWord('NEEDS_CALL')]);
  await reception.submitSearch();
  await expect(reception.count).toHaveText(buildBookingsCount(2));
  await expect(reception.locateCard(requested.lastName)).toHaveCount(1);
  await expect(reception.locateCard(needsCall.lastName)).toHaveCount(1);
  await expect(reception.locateCard(cancelled.lastName)).toHaveCount(0);
  expect(reception.readQuery().getAll('status').sort()).toEqual([
    StoredStatus.NeedsCall,
    StoredStatus.Requested,
  ]);
});

test("F-29 AC-2: the guest's name narrows the list and is in the URL", async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const wanted = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  const unwanted = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_FAR_DAY)
  );
  await reception.open();
  await reception.typeGuest(wanted.lastName);
  await reception.submitSearch();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.locateCard(wanted.lastName)).toHaveCount(1);
  await expect(reception.locateCard(unwanted.lastName)).toHaveCount(0);
  expect(reception.readQuery().get('guest')).toBe(wanted.lastName);
});

test("F-29 AC-2: the guest's phone narrows the list", async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const wanted = await createStayOfNewCustomer({ api, made }, frontDesk, {
    ...buildConfirmedStay(RECEPTION_NEAR_DAY),
    phone: RECEPTION_PHONE,
  });
  const unwanted = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_FAR_DAY)
  );
  await reception.open();
  await reception.typeGuest(RECEPTION_PHONE);
  await reception.submitSearch();
  await expect(reception.locateCard(wanted.lastName)).toHaveCount(1);
  await expect(reception.locateCard(unwanted.lastName)).toHaveCount(0);
  expect(reception.readQuery().get('guest')).toBe(RECEPTION_PHONE);
});

test('F-29 AC-2: a page opened with the filter in its URL shows the filter and the narrowed list', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const wanted = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Requested,
    fromToday: RECEPTION_NEAR_DAY,
    nights: RECEPTION_ONE_NIGHT,
  });
  await createStayOfNewCustomer({ api, made }, frontDesk, buildConfirmedStay(RECEPTION_FAR_DAY));
  const query = new URLSearchParams({ status: StoredStatus.Requested, guest: wanted.lastName });
  await reception.open(query);
  await expect(reception.guest).toHaveValue(wanted.lastName);
  await expect(reception.filterBar.getByText(readStateWord('REQUESTED'))).toBeVisible();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.locateCard(wanted.lastName)).toHaveCount(1);
});

test('F-29 AC-2: a reload keeps the filter', async ({ api, made, frontDesk, page, reception }) => {
  const wanted = await createStayOfNewCustomer({ api, made }, frontDesk, {
    status: StoredStatus.Requested,
    fromToday: RECEPTION_NEAR_DAY,
    nights: RECEPTION_ONE_NIGHT,
  });
  await createStayOfNewCustomer({ api, made }, frontDesk, buildConfirmedStay(RECEPTION_FAR_DAY));
  await reception.open();
  await reception.chooseStates([readStateWord('REQUESTED')]);
  await reception.submitSearch();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await page.reload();
  await expect(reception.filterBar.getByText(readStateWord('REQUESTED'))).toBeVisible();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.locateCard(wanted.lastName)).toHaveCount(1);
});

test('F-29 AC-2: a receptionist of one hotel has no hotel filter and no hotel on a card', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const booking = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await reception.open();
  await expect(reception.locateCard(booking.lastName)).toHaveCount(1);
  await expect(reception.hotelFilter).toHaveCount(0);
  await expect(reception.locateCard(booking.lastName)).not.toContainText(frontDesk.hotel.name);
});
