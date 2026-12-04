import { expect, test } from '../support/fixtures/reception.ts';
import {
  buildConfirmedStay,
  RECEPTION_FAR_DAY,
  RECEPTION_NEAR_DAY,
} from '../support/reception-data.ts';
import { createStayOfNewCustomer } from '../support/desk.ts';
import { AppRoute } from '../support/routes.ts';
import { buildBookingsCount, RECEPTION_TEXT } from '../support/reception-texts.ts';

const SERVER_ERROR = 500;
const LIST_REQUESTS = /\/desk\/bookings(\?|$)/;

test("F-29 AC-4: /reception with a booking's id shows that booking and no other", async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const opened = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  const other = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_FAR_DAY)
  );
  await reception.open(new URLSearchParams({ bookingId: opened.id }));
  await expect(reception.cards).toHaveCount(1);
  await expect(reception.cards.first()).toContainText(opened.lastName);
  await expect(reception.locateCard(other.lastName)).toHaveCount(0);
});

test('F-29 AC-4: an opened booking is marked as the one from the notification', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const opened = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await reception.open(new URLSearchParams({ bookingId: opened.id }));
  await expect(reception.count).toHaveText(RECEPTION_TEXT.fromNotification);
  await expect(reception.all).toHaveAttribute('href', AppRoute.Reception);
});

test('F-29 AC-4: «Усі» leads from the opened booking to the whole list', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const opened = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await createStayOfNewCustomer({ api, made }, frontDesk, buildConfirmedStay(RECEPTION_FAR_DAY));
  await reception.open(new URLSearchParams({ bookingId: opened.id }));
  await expect(reception.cards).toHaveCount(1);
  await reception.all.click();
  await expect(reception.count).toHaveText(buildBookingsCount(2));
  await expect(reception.cards).toHaveCount(2);
});

test("F-29 AC-4: a booking of another hotel is not shown, the page says it is not among the receptionist's @BKG-DESK-001", async ({
  api,
  made,
  frontDesk,
  otherDesk,
  reception,
}) => {
  const foreign = await createStayOfNewCustomer(
    { api, made },
    otherDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await reception.open(new URLSearchParams({ bookingId: foreign.id }));
  await expect(reception.error).toContainText(RECEPTION_TEXT.notFoundHint);
  await expect(reception.cards).toHaveCount(0);
  expect(frontDesk.hotel.id).not.toBe(otherDesk.hotel.id);
});

test('F-29 AC-4: a hotel without bookings says that no booking was found', async ({
  reception,
}) => {
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(0));
  await expect(reception.empty).toBeVisible();
  await expect(reception.cards).toHaveCount(0);
});

test('F-29 AC-4: a filter that finds nothing says that no booking was found and «Скинути» brings the list back', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const booking = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await reception.open(new URLSearchParams({ guest: `${booking.lastName}zz` }));
  await expect(reception.empty).toBeVisible();
  await expect(reception.locateCard(booking.lastName)).toHaveCount(0);
  await reception.resetButton.click();
  await expect(reception.locateCard(booking.lastName)).toHaveCount(1);
  await expect(reception.empty).toHaveCount(0);
  expect(reception.readQuery().has('guest')).toBe(false);
});

test('F-29 AC-4: while the list loads the cards and the count wait, and the list comes after', async ({
  api,
  made,
  frontDesk,
  page,
  reception,
}) => {
  const booking = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  let release: () => void = () => undefined;
  const held = new Promise<void>(resolve => {
    release = resolve;
  });
  await page.route(LIST_REQUESTS, async route => {
    await held;
    await route.continue();
  });
  try {
    await page.goto(AppRoute.Reception);
    await expect(reception.heading).toBeVisible();
    await expect(page.getByRole('main').getByRole('list').first()).toHaveAttribute(
      'aria-busy',
      'true'
    );
    await expect(reception.cards).toHaveCount(0);
    await expect(reception.count).toBeHidden();
  } finally {
    release();
  }
  await expect(reception.locateCard(booking.lastName)).toHaveCount(1);
  await expect(reception.count).toHaveText(buildBookingsCount(1));
});

test('F-29 AC-4: a failed request shows a message with a retry, and the retry brings the list', async ({
  api,
  made,
  frontDesk,
  page,
  reception,
}) => {
  const booking = await createStayOfNewCustomer(
    { api, made },
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  await page.route(LIST_REQUESTS, route =>
    route.fulfill({ status: SERVER_ERROR, json: { title: 'Server error' } })
  );
  await reception.open();
  await expect(
    reception.error.getByRole('heading', { name: RECEPTION_TEXT.errorTitle })
  ).toBeVisible();
  await expect(reception.cards).toHaveCount(0);
  await page.unroute(LIST_REQUESTS);
  await reception.retryButton.click();
  await expect(reception.locateCard(booking.lastName)).toHaveCount(1);
  await expect(reception.error).toHaveCount(0);
});
