import { expect, type Page } from '@playwright/test';
import { BookingChangePage } from './booking-change.page.ts';
import { HotelPage } from './hotel-page.page.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { createCustomerBooking, JOURNEY_GUESTS } from '../support/customer-journey.ts';
import { test } from '../support/fixtures/customer-journey.ts';
import { readLayoutWidths, readOwnWidth } from '../support/layout.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const widths = await readLayoutWidths(page);
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
}

for (const width of ALL_VIEWPORTS) {
  test(`F-21 AC-7: the hotel page with its rooms does not scroll sideways at ${width} px`, async ({
    page,
    journey,
  }) => {
    await setViewport(page, width);
    const hotelPage = new HotelPage(page);
    await hotelPage.expectOffered(journey.hotel.hotel.id, journey.stay, journey.hotel.room.name);
    await expectNoSidewaysScroll(page);
  });

  test(`F-22 AC-6: the room's dialog does not scroll sideways at ${width} px`, async ({
    page,
    journey,
  }) => {
    await setViewport(page, width);
    const hotelPage = new HotelPage(page);
    await hotelPage.open(journey.hotel.hotel.id, journey.stay, JOURNEY_GUESTS);
    await hotelPage.openRoom(journey.hotel.room.name);
    const own = await readOwnWidth(hotelPage.dialog);
    expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
    await expectNoSidewaysScroll(page);
  });

  test(`F-25 AC-6: My bookings with a booking does not scroll sideways at ${width} px`, async ({
    page,
    api,
    customer,
    journey,
  }) => {
    await createCustomerBooking(api, customer, { room: journey.hotel, stay: journey.stay });
    await setViewport(page, width);
    const bookings = new MyBookingsPage(page);
    await bookings.open();
    await expect(bookings.locateCard(journey.hotel.hotel.name)).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test(`F-26 AC-6: the change form does not scroll sideways at ${width} px`, async ({
    page,
    api,
    customer,
    journey,
  }) => {
    await createCustomerBooking(api, customer, { room: journey.hotel, stay: journey.stay });
    await setViewport(page, width);
    const bookings = new MyBookingsPage(page);
    await bookings.open();
    await bookings.locateChangeLink(journey.hotel.hotel.name).click();
    await new BookingChangePage(page).waitToOpen();
    await expectNoSidewaysScroll(page);
  });
}
