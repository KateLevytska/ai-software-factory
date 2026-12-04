import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { FORM_LATITUDE, FORM_LONGITUDE, FORM_STARS } from '../support/admin-hotel-form-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { ADMIN_HOTELS_NEW_ROUTE } from '../support/admin-hotels-texts.ts';
import {
  buildHotelPrefix,
  buildMapLink,
  countHotelsNamed,
  createHotel,
} from '../support/hotels.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

test('F-34 AC-5: leaving a form nothing was changed in asks nothing', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.back.click();

  await expect(page).toHaveURL(new RegExp(`${AppRoute.AdminHotels}$`));
  await expect(form.leaveDialog).toHaveCount(0);
});

test('F-34 AC-5: leaving with unsaved changes asks first and does not leave yet', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.name.fill(buildHotelPrefix());
  await form.back.click();

  await expect(form.leaveDialog).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${ADMIN_HOTELS_NEW_ROUTE}$`));
});

test('F-34 AC-5: staying keeps the values', async ({ page, api, made }) => {
  const name = buildHotelPrefix();
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.name.fill(name);
  await form.back.click();
  await form.stay.click();

  await expect(form.leaveDialog).toHaveCount(0);
  await expect(form.name).toHaveValue(name);
  await expect(page).toHaveURL(new RegExp(`${ADMIN_HOTELS_NEW_ROUTE}$`));
});

test('F-34 AC-5: leaving after the question goes to the hotels and saves nothing', async ({
  page,
  api,
  made,
  desk,
}) => {
  const name = buildHotelPrefix();
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name,
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  await form.back.click();
  await form.leave.click();

  await expect(page).toHaveURL(new RegExp(`${AppRoute.AdminHotels}$`));
  await expect.poll(() => countHotelsNamed(api, desk.token, name)).toBe(0);
});

test("F-34 AC-5: a changed hotel's form asks before leaving too", async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await expect(form.name).toHaveValue(hotel.name);
  await form.description.fill('changed');
  await form.back.click();

  await expect(form.leaveDialog).toBeVisible();
});

test('F-34 AC-5: after a save nothing is unsaved and leaving asks nothing', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);
  await form.description.fill('changed and saved');
  await form.save.click();

  await expect(page).toHaveURL(new RegExp(`${AppRoute.AdminHotels}$`));
  await expect(form.leaveDialog).toHaveCount(0);
});
