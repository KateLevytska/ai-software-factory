import { expect, type Page } from '@playwright/test';
import { BookingChangePage } from './booking-change.page.ts';
import { CHANGE_TEXT } from '../support/booking-change-ui.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';

/** The three states of the form worth measuring: closed over its values, a step with the calendar open, the rooms of a hotel listed. */
const STATES = [
  {
    name: 'filled',
    prepare: async (form: BookingChangePage): Promise<void> => {
      await expect(form.save).toBeEnabled();
    },
  },
  {
    name: 'its calendar open',
    prepare: async (form: BookingChangePage): Promise<void> => {
      await form.openStep(CHANGE_TEXT.changeDates);
      await form.dates.click();
      await expect(form.datePanel).toBeVisible();
    },
  },
  {
    name: 'the rooms of a hotel listed',
    prepare: async (form: BookingChangePage, hotelName: string): Promise<void> => {
      await form.chooseHotel(hotelName);
      await expect(form.locateRoom(`${hotelName} room`)).toBeVisible();
    },
  },
];

async function expectFormFitsWindow(page: Page): Promise<void> {
  const widths = await readLayoutWidths(page);
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
}

for (const width of ALL_VIEWPORTS) {
  for (const row of STATES) {
    test(`F-26 AC-6: the form with ${row.name} does not scroll sideways at ${width} px`, async ({
      page,
      journey,
      bookingId,
    }) => {
      await setViewport(page, width);
      const form = new BookingChangePage(page);
      await form.open(bookingId);
      await row.prepare(form, journey.other.hotel.name);

      await expectFormFitsWindow(page);
    });
  }
}
