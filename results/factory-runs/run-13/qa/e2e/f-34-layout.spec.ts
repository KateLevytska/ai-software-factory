import { mergeTests, type Page } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import {
  HOTEL_FORM_TEXT,
  HOTEL_PHOTO_COUNT,
  FORM_STARS,
} from '../support/admin-hotel-form-texts.ts';
import { buildUnreadableMapLink, createHotelWithPhotos } from '../support/admin-hotel-form.ts';
import { buildLongestName } from '../support/admin-hotels.ts';
import type { Made } from '../support/accounts.ts';
import { buildHotelPrefix, type HotelDesk } from '../support/hotels.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { AdminHotelFormPage } from './admin-hotel-form.page.ts';

const test = mergeTests(browser, hotels);

enum FormState {
  New = 'a new form',
  Filled = 'a hotel with photos and the longest name',
  Refused = 'the refused map link',
  Question = 'the question before leaving',
}

interface FormStateVisit {
  page: Page;
  api: APIRequestContext;
  made: Made;
  desk: HotelDesk;
}

/** Brings the form into the state. */
async function openFormState(visit: FormStateVisit, state: FormState): Promise<void> {
  const form = new AdminHotelFormPage(visit.page);
  const lead = { api: visit.api, made: visit.made };
  if (state === FormState.Filled) {
    const { hotel } = await createHotelWithPhotos(visit.api, visit.desk, {
      count: HOTEL_PHOTO_COUNT,
      overrides: { name: buildLongestName(buildHotelPrefix()) },
    });
    await form.openHotel(lead, hotel.id);
    await expect(form.photoRows).toHaveCount(HOTEL_PHOTO_COUNT);
    return;
  }
  await form.openNew(lead);
  if (state === FormState.New) return;
  const fill = { name: buildHotelPrefix(), stars: FORM_STARS, mapLink: buildUnreadableMapLink() };
  await form.chooseRequiredValues(fill);
  if (state === FormState.Question) {
    await form.back.click();
    await expect(form.leaveDialog).toBeVisible();
    return;
  }
  await form.save.click();
  await expect(form.main.getByText(HOTEL_FORM_TEXT.mapLinkRefused)).toBeVisible();
}

for (const width of ALL_VIEWPORTS) {
  for (const state of Object.values(FormState)) {
    test(`F-34 AC-6: ${state} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      desk,
    }) => {
      await setViewport(page, width);
      await openFormState({ page, api, made, desk }, state);

      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
    });
  }
}
