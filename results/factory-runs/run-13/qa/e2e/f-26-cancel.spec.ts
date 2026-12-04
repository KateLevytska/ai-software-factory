import { expect } from '@playwright/test';
import { readSession } from '../support/accounts.ts';
import { MyBookingsPage } from './my-bookings.page.ts';
import { CHANGE_TEXT, closeQuestion, QUESTION_CLOSERS } from '../support/booking-change-ui.ts';
import { readBooking } from '../support/bookings.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { test } from '../support/fixtures/booking-change-ui.ts';
import { recordApiRequests } from '../support/network.ts';

test('F-26 AC-5: the cancellation asks first with «Скасувати» and «Назад»', async ({
  page,
  api,
  customer,
  journey,
  bookingId,
}) => {
  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.locateAction(journey.hotel.hotel.name, JOURNEY_TEXT.cancel).click();

  const question = page.getByRole('dialog', { name: JOURNEY_TEXT.cancelQuestion });
  await expect(question).toBeVisible();
  await expect(
    question.getByRole('button', { name: JOURNEY_TEXT.cancel, exact: true })
  ).toBeVisible();
  await expect(question.getByRole('button', { name: CHANGE_TEXT.back, exact: true })).toBeVisible();
  const stored = await readBooking(api, readSession(customer).accessToken, bookingId);
  expect(stored.status).toBe('REQUESTED');
});

test('F-26 AC-5: the confirmed cancellation moves the booking to the cancelled tab @BKG-LC-001', async ({
  page,
  api,
  customer,
  journey,
  bookingId,
}) => {
  const bookings = new MyBookingsPage(page);
  await bookings.open();
  await bookings.cancel(journey.hotel.hotel.name);

  await bookings.openTab(JOURNEY_TEXT.upcomingTab);
  await expect(bookings.locateCard(journey.hotel.hotel.name)).toHaveCount(0);
  await bookings.openTab(JOURNEY_TEXT.cancelledTab);
  await expect(
    bookings.locateCard(journey.hotel.hotel.name).getByText(JOURNEY_TEXT.cancelledState)
  ).toBeVisible();
  const stored = await readBooking(api, readSession(customer).accessToken, bookingId);
  expect(stored.status).toBe('CANCELLED');
});

for (const row of QUESTION_CLOSERS) {
  test(`F-26 AC-5: closing the cancellation question with ${row.name} changes nothing`, async ({
    page,
    api,
    customer,
    journey,
    bookingId,
  }) => {
    const requests = recordApiRequests(page);
    const bookings = new MyBookingsPage(page);
    await bookings.open();
    await bookings.locateAction(journey.hotel.hotel.name, JOURNEY_TEXT.cancel).click();
    const question = page.getByRole('dialog', { name: JOURNEY_TEXT.cancelQuestion });
    await closeQuestion(question, row.how, CHANGE_TEXT.back);

    await expect(question).toBeHidden();
    const card = bookings.locateCard(journey.hotel.hotel.name);
    await expect(card.getByText(JOURNEY_TEXT.waitingState)).toBeVisible();
    await expect(card.getByText(JOURNEY_TEXT.cancelledState)).toHaveCount(0);
    expect(requests.filter(request => request.method === 'POST')).toEqual([]);
    const stored = await readBooking(api, readSession(customer).accessToken, bookingId);
    expect(stored.status).toBe('REQUESTED');
  });
}
