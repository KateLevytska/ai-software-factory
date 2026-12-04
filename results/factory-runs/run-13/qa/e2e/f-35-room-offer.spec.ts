import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as roomsFixture } from '../support/fixtures/rooms.ts';
import { buildRoomFields } from '../support/admin-rooms.ts';
import { buildIsoStayFromNextMonth } from '../support/dates.ts';
import { HotelPage } from './hotel-page.page.ts';
import { AdminRoomFormPage } from './admin-room-form.page.ts';

const test = mergeTests(browser, roomsFixture);

const OFFERED_NIGHTS = 2;

test('F-35 AC-4: a room saved in the form is offered on its hotel’s page @BKG-RES-001', async ({
  page,
  api,
  made,
  hotel,
}) => {
  const stay = buildIsoStayFromNextMonth(OFFERED_NIGHTS);
  const fields = buildRoomFields();
  const hotelPage = new HotelPage(page);
  const form = new AdminRoomFormPage(page);
  await hotelPage.expectNothingOffered(hotel.id, stay, fields.name);
  await form.openNewAsAdmin({ api, made }, hotel.id);
  await form.enterFields(fields);

  await form.submit();
  await expect(form.savedToast).toBeVisible();

  await hotelPage.expectOffered(hotel.id, stay, fields.name);
});
