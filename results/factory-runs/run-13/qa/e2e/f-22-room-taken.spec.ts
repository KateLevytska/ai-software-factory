import { expect } from '@playwright/test';
import { buildBookingBody, createBooking, type BookableRoom } from '../support/bookings.ts';
import type { Stay } from '../support/dates.ts';
import { buildPhone } from '../support/free-rooms.ts';
import { test } from '../support/fixtures/room-booking.ts';
import { HttpStatus, type Problem } from '../support/http.ts';
import { recordApiRequests } from '../support/network.ts';
import { RuleId } from '../support/rule-id.ts';
import {
  buildOffersPath,
  buildRoomStay,
  createBookingRefusal,
  waitForBookingResponse,
} from '../support/room-booking.ts';
import { BOOKING_TEXT } from '../support/room-booking-texts.ts';
import { RoomBookingPage } from './room-booking.page.ts';
import type { HeaderVisit } from './header.page.ts';

const TAKEN_TITLE = 'Номер зайнято';
const GUESTS_OF_THE_OTHER = 1;

/** A signed-in customer has the room's dialog open when another guest books the same stay; returns the stay. */
async function openRoomTakenMeanwhile(
  view: RoomBookingPage,
  visit: HeaderVisit & { rivalToken: string },
  target: BookableRoom
): Promise<Stay> {
  const stay = buildRoomStay(target);
  await view.signInAsCustomer(visit, buildPhone());
  await view.openRoomDialog(target, stay);
  await createBooking(
    visit.api,
    visit.rivalToken,
    buildBookingBody(target.room.id, stay, { guests: GUESTS_OF_THE_OTHER })
  );
  return stay;
}

test('F-22 AC-4: a room taken meanwhile shows a message that names the room', async ({
  page,
  api,
  made,
  stayRoom,
  customer,
}) => {
  const view = new RoomBookingPage(page);
  await openRoomTakenMeanwhile(view, { api, made, rivalToken: customer.accessToken }, stayRoom);
  await view.bookInDialog.click();

  await expect(view.dialog).toHaveAccessibleName(TAKEN_TITLE);
  await expect(view.dialog.getByRole('alert')).toContainText(`«${stayRoom.room.name}»`);
});

test('F-22 AC-4: the API refuses the room taken meanwhile with a conflict @BKG-INV-001', async ({
  page,
  api,
  made,
  stayRoom,
  customer,
}) => {
  const view = new RoomBookingPage(page);
  await openRoomTakenMeanwhile(view, { api, made, rivalToken: customer.accessToken }, stayRoom);
  const answered = waitForBookingResponse(page);
  await view.bookInDialog.click();

  const response = await answered;
  expect(response.status()).toBe(HttpStatus.Conflict);
  expect(((await response.json()) as Problem).rule).toBe(RuleId.BkgInv001);
});

test('F-22 AC-4: «Знайти» closes the dialog and the rooms are searched again', async ({
  page,
  api,
  made,
  stayRoom,
  customer,
}) => {
  const requests = recordApiRequests(page);
  const view = new RoomBookingPage(page);
  await openRoomTakenMeanwhile(view, { api, made, rivalToken: customer.accessToken }, stayRoom);
  const isOffersRequest = (request: { method: string; path: string }): boolean =>
    request.method === 'GET' && request.path === buildOffersPath(stayRoom.hotel.id);
  const searchesBefore = requests.filter(isOffersRequest).length;
  await view.bookInDialog.click();
  await expect(view.dialog).toHaveAccessibleName(TAKEN_TITLE);
  await view.dialog.getByRole('button', { name: BOOKING_TEXT.search }).click();

  await expect(view.dialog).toHaveCount(0);
  await expect.poll(() => requests.filter(isOffersRequest).length).toBeGreaterThan(searchesBefore);
  await expect(view.locateCard(stayRoom.room.name)).toHaveCount(0);
  await expect(page.getByText(BOOKING_TEXT.noRooms, { exact: true })).toBeVisible();
});

test('F-22 AC-4: a 422 of the API for the phone is shown in words at the phone field', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const view = new RoomBookingPage(page);
  await view.openPhoneQuestion({ api, made }, stayRoom, buildRoomStay(stayRoom));
  await view.phone.fill(buildPhone());
  await expect(view.bookInDialog).toBeEnabled();
  await createBookingRefusal(page, 'phone');
  await view.bookInDialog.click();

  await expect(view.phoneError).toBeVisible();
  await expect(view.phone).toHaveAttribute('aria-invalid', 'true');
  await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.phoneTitle);
  await expect(view.dialog.getByText('is not valid')).toHaveCount(0);
});
