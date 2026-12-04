import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import {
  HOTEL_FORM_TEXT,
  SAMPLE_COUNTRY,
  SAMPLE_TIME_ZONE,
  SAMPLE_TIME_ZONE_SEARCH,
} from '../support/admin-hotel-form-texts.ts';
import { AccountStatus } from '../support/accounts.ts';
import { buildStarsCount } from '../support/admin-hotels-texts.ts';
import { AMENITY_WORDS } from '../support/hotels-list-texts.ts';
import { buildLetterToken, createHotel, createReceptionist } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

test('F-34 AC-1: the form of a new hotel has every field the hotel has', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });

  await expect(form.name).toBeVisible();
  await expect(form.city).toBeVisible();
  await expect(form.country).toBeVisible();
  await expect(form.stars).toBeVisible();
  await expect(form.description).toBeVisible();
  await expect(form.timeZone).toBeVisible();
  await expect(form.checkInTime).toBeVisible();
  await expect(form.mapLink).toBeVisible();
  await expect(page.getByRole('combobox', { name: HOTEL_FORM_TEXT.amenities })).toBeAttached();
  await expect(page.getByRole('combobox', { name: HOTEL_FORM_TEXT.receptionists })).toBeAttached();
});

test('F-34 AC-1: no time zone is chosen in a new form @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.timeZone.click();
  await expect(page.getByRole('option').first()).toBeVisible();

  await expect(page.getByRole('option', { selected: true })).toHaveCount(0);
});

test('F-34 AC-1: the check-in time starts as domain.stay.checkInTime', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });

  await expect(form.checkInTime).toHaveValue(PRODUCT_CONFIG.domain.stay.checkInTime);
});

test('F-34 AC-1: the time zone list is searched and offers only the zones that match @BKG-RES-003', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.timeZone.click();
  await page
    .getByRole('searchbox', { name: HOTEL_FORM_TEXT.timeZoneSearch })
    .fill(SAMPLE_TIME_ZONE_SEARCH);

  await expect(page.getByRole('option')).toHaveText([SAMPLE_TIME_ZONE]);
});

test('F-34 AC-1: the amenities are chosen from a list, not typed', async ({ page, api, made }) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseAmenity(AMENITY_WORDS.wifi);

  await expect(form.main.getByText(AMENITY_WORDS.wifi, { exact: true })).toBeVisible();
});

test('F-34 AC-1: the receptionists are chosen from the list of active ones @BKG-STAFF-001', async ({
  page,
  api,
  made,
  desk,
}) => {
  const lastName = `Qa${buildLetterToken()}`;
  await createReceptionist(api, desk, { firstName: 'Zoryana', lastName });
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseReceptionist(lastName, lastName);

  await expect(form.main.getByText(lastName)).toBeVisible();
});

for (const status of [AccountStatus.Blocked, AccountStatus.Archived]) {
  test(`F-34 AC-1: a receptionist who is ${status.toLowerCase()} is not offered next to an active one @BKG-STAFF-001`, async ({
    page,
    api,
    made,
    desk,
  }) => {
    const token = `Qa${buildLetterToken()}`;
    const active = `${token}Active`;
    const closed = `${token}Closed`;
    await createReceptionist(api, desk, { firstName: 'Zoryana', lastName: active });
    await createReceptionist(api, desk, { firstName: 'Zoryana', lastName: closed, status });
    const form = new AdminHotelFormPage(page);
    await form.openNew({ api, made });
    await form.searchReceptionists(token);
    await expect(page.getByRole('option').filter({ hasText: active })).toBeVisible();

    await expect(page.getByRole('option').filter({ hasText: closed })).toHaveCount(0);
  });
}

test("F-34 AC-1: the form of a hotel opens with the hotel's values", async ({
  page,
  api,
  made,
  desk,
}) => {
  const lastName = `Qa${buildLetterToken()}`;
  const receptionist = await createReceptionist(api, desk, { firstName: 'Zoryana', lastName });
  const hotel = await createHotel(api, desk, {
    city: 'Lviv',
    country: SAMPLE_COUNTRY,
    description: 'Opens with values',
    stars: 5,
    checkInTime: '15:30',
    receptionistIds: [receptionist.id],
  });
  const form = new AdminHotelFormPage(page);
  await form.openHotel({ api, made }, hotel.id);

  await expect(form.changeHeading).toBeVisible();
  await expect(form.name).toHaveValue(hotel.name);
  await expect(form.city).toHaveValue(hotel.city);
  await expect(form.country).toHaveText(SAMPLE_COUNTRY);
  await expect(form.description).toHaveValue(hotel.description);
  await expect(form.checkInTime).toHaveValue('15:30');
  await expect(form.mapLink).toHaveValue(hotel.mapLink);
  await expect(form.timeZone).toHaveText(hotel.timeZone);
  await expect(form.stars).toHaveText(buildStarsCount(5));
  await expect(form.main.getByText(AMENITY_WORDS.wifi, { exact: true })).toBeVisible();
  await expect(form.main.getByText(lastName)).toBeVisible();
});
