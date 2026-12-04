import { expect } from '@playwright/test';
import { buildPhone } from '../support/free-rooms.ts';
import { test } from '../support/fixtures/room-booking.ts';
import { recordApiRequests } from '../support/network.ts';
import { buildRoomStay, lockBookingRequests, listBookingPosts } from '../support/room-booking.ts';
import { RoomBookingPage } from './room-booking.page.ts';

test('F-22 AC-5: a second press while the request runs sends nothing', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const requests = recordApiRequests(page);
  const view = new RoomBookingPage(page);
  await view.signInAsCustomer({ api, made }, buildPhone());
  await view.openRoomDialog(stayRoom, buildRoomStay(stayRoom));
  const release = await lockBookingRequests(page);
  await view.bookInDialog.click();
  await expect(view.bookInDialog).toBeDisabled();
  await view.bookInDialog.click({ force: true });
  await view.bookInDialog.press('Enter');
  release();

  await expect(view.booked).toBeVisible();
  expect(listBookingPosts(requests)).toHaveLength(1);
});
