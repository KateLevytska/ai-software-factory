import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import {
  HOTEL_FORM_TEXT,
  FORM_LATITUDE,
  FORM_LONGITUDE,
  FORM_STARS,
  RAW_SERVER_MESSAGE,
} from '../support/admin-hotel-form-texts.ts';
import {
  buildHotelPrefix,
  buildLetterToken,
  buildMapLink,
  countHotelsNamed,
  createReceptionist,
} from '../support/hotels.ts';
import { buildUnreadableMapLink } from '../support/admin-hotel-form.ts';
import { changeStaffStatus, StaffAction } from '../support/staff-status.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

test('F-34 AC-4: a map link without a place is refused at its field in words @BKG-RES-003', async ({
  page,
  api,
  made,
  desk,
}) => {
  const name = buildHotelPrefix();
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({ name, stars: FORM_STARS, mapLink: buildUnreadableMapLink() });
  await form.save.click();

  await expect(form.mapLink).toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.mapLinkRefused)
  );
  await expect(form.savedToast).toHaveCount(0);
  await expect.poll(() => countHotelsNamed(api, desk.token, name)).toBe(0);
});

test('F-34 AC-4: the refusal of the map link goes away when the link is changed', async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name: buildHotelPrefix(),
    stars: FORM_STARS,
    mapLink: buildUnreadableMapLink(),
  });
  await form.save.click();
  await expect(form.mapLink).toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.mapLinkRefused)
  );
  await form.mapLink.fill(buildMapLink(FORM_LATITUDE, FORM_LONGITUDE));

  await expect(form.mapLink).not.toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.mapLinkRefused)
  );
  await expect(form.save).toBeEnabled();
});

test("F-34 AC-4: a refused time zone is shown at its field in the client's words", async ({
  page,
  api,
  made,
}) => {
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name: buildHotelPrefix(),
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  await form.failSaves([{ field: 'timeZone', message: RAW_SERVER_MESSAGE }]);
  await form.save.click();

  await expect(form.timeZone).toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.timeZoneRequired)
  );
  await expect(form.main.getByText(RAW_SERVER_MESSAGE)).toHaveCount(0);
});

test('F-34 AC-4: a receptionist who is no longer active is refused at the receptionists in words @BKG-STAFF-001', async ({
  page,
  api,
  made,
  desk,
}) => {
  const lastName = `Qa${buildLetterToken()}`;
  const receptionist = await createReceptionist(api, desk, { firstName: 'Zoryana', lastName });
  const form = new AdminHotelFormPage(page);
  await form.openNew({ api, made });
  await form.chooseRequiredValues({
    name: buildHotelPrefix(),
    stars: FORM_STARS,
    mapLink: buildMapLink(FORM_LATITUDE, FORM_LONGITUDE),
  });
  await form.chooseReceptionist(lastName, lastName);
  await changeStaffStatus(api, desk.token, { action: StaffAction.Archive, ids: [receptionist.id] });
  await form.save.click();

  await expect(form.receptionists).toHaveAccessibleDescription(
    new RegExp(HOTEL_FORM_TEXT.receptionistGone)
  );
  await expect(form.savedToast).toHaveCount(0);
});
