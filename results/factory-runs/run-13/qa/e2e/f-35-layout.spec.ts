import { mergeTests, type APIRequestContext, type Page } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import type { Made } from '../support/accounts.ts';
import { buildRoomFields } from '../support/admin-rooms.ts';
import { createRoom, type AdminHotel, type Caller } from '../support/hotels.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';
import { AdminRoomsPage } from './admin-rooms.page.ts';

const test = mergeTests(browser, roomsFixture);

enum RoomsPageState {
  Rows = 'the rooms',
  Question = 'the question before deleting a room',
  Empty = 'the empty list',
  Error = 'the failed request',
  NewForm = 'the form of a new room',
  RoomForm = 'the form of a room',
  LeaveQuestion = 'the question before leaving a room form',
}

interface RoomsStateVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
  admin: Caller;
  hotel: Pick<AdminHotel, 'id'>;
}

const LIST_STATES = [
  RoomsPageState.Rows,
  RoomsPageState.Question,
  RoomsPageState.Empty,
  RoomsPageState.Error,
];

/** Brings the rooms page into the state. */
async function openListState(visit: RoomsStateVisit, state: RoomsPageState): Promise<void> {
  const rooms = new AdminRoomsPage(visit.page);
  if (state === RoomsPageState.Empty) {
    await rooms.openAsAdmin(visit, visit.hotel.id);
    await expect(rooms.emptyTitle).toBeVisible();
    return;
  }
  const room = await createRoom(visit.admin, visit.hotel.id, buildRoomFields());
  if (state === RoomsPageState.Error) await rooms.failNextListRequest(visit.hotel.id);
  await rooms.openAsAdmin(visit, visit.hotel.id);
  if (state === RoomsPageState.Error) await expect(rooms.errorState).toBeVisible();
  else await expect(rooms.locateRow(room.name)).toBeVisible();
  if (state === RoomsPageState.Question) await rooms.askToRemove(room.name);
}

/** Brings the form into the state. */
async function openRoomFormState(visit: RoomsStateVisit, state: RoomsPageState): Promise<void> {
  const form = new AdminRoomFormPage(visit.page);
  if (state === RoomsPageState.NewForm) {
    await form.openNewAsAdmin(visit, visit.hotel.id);
    return;
  }
  const room = await createRoom(visit.admin, visit.hotel.id, buildRoomFields());
  await form.openRoomAsAdmin(visit, room.id);
  if (state === RoomsPageState.LeaveQuestion) {
    await form.enterFields({ name: `${room.name} changed` });
    await form.askToLeave();
  }
}

async function openRoomsState(visit: RoomsStateVisit, state: RoomsPageState): Promise<void> {
  if (LIST_STATES.includes(state)) await openListState(visit, state);
  else await openRoomFormState(visit, state);
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(RoomsPageState)) {
    test(`F-35 AC-6: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      admin,
      hotel,
    }) => {
      await setViewport(page, width);
      await openRoomsState({ page, api, made, admin, hotel }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
