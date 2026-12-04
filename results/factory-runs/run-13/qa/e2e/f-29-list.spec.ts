import { expect, test } from '../support/fixtures/reception.ts';
import {
  buildConfirmedStay,
  RECEPTION_NEAR_DAY,
  RECEPTION_PAST_DAY,
} from '../support/reception-data.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  createCustomerStay,
  createNamedCustomer,
  createStayOfNewCustomer,
  createStaysOnDays,
  DESK_STATE_STAYS,
} from '../support/desk.ts';
import { StoredStatus } from '../support/free-rooms.ts';
import { buildBookingsCount, buildGreeting } from '../support/reception-texts.ts';

const RECEPTION_PAGE_SIZE = PRODUCT_CONFIG.domain.pages.desk;

/** Days from today of `count` stays, one after another. */
function listDays(count: number): number[] {
  return Array.from({ length: count }, (_, index) => RECEPTION_NEAR_DAY + index);
}

test('F-29 AC-1: the page greets the receptionist by name and role', async ({
  reception,
  frontDesk,
}) => {
  await reception.open();
  await expect(reception.heading).toHaveText(
    buildGreeting(frontDesk.firstName, frontDesk.lastName)
  );
  await expect(reception.heading).toHaveCount(1);
});

test('F-29 AC-1: the bookings are listed nearest check-in first, the stays that are over last', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const visit = { api, made };
  const far = await createStayOfNewCustomer(visit, frontDesk, buildConfirmedStay(14));
  const past = await createStayOfNewCustomer(
    visit,
    frontDesk,
    buildConfirmedStay(RECEPTION_PAST_DAY)
  );
  const near = await createStayOfNewCustomer(
    visit,
    frontDesk,
    buildConfirmedStay(RECEPTION_NEAR_DAY)
  );
  const middle = await createStayOfNewCustomer(visit, frontDesk, buildConfirmedStay(12));
  await reception.open();
  await expect(reception.cards).toHaveCount(4);
  const expectedOrder = [near, middle, far, past];
  for (const [position, booking] of expectedOrder.entries())
    await expect(reception.cards.nth(position)).toContainText(booking.lastName);
});

for (const count of [1, 3, 5]) {
  test(`F-29 AC-1: ${count} bookings are counted in words`, async ({
    api,
    made,
    frontDesk,
    reception,
  }) => {
    const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
    await createStaysOnDays(api, frontDesk, { customerId: customer.id, days: listDays(count) });
    await reception.open();
    await expect(reception.count).toHaveText(buildBookingsCount(count));
    await expect(reception.cards).toHaveCount(count);
  });
}

test('F-29 AC-1: a page holds exactly domain.pages.desk bookings and the rest waits on the next page', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
  await createStaysOnDays(api, frontDesk, {
    customerId: customer.id,
    days: listDays(RECEPTION_PAGE_SIZE + 1),
  });
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(RECEPTION_PAGE_SIZE + 1));
  await expect(reception.cards).toHaveCount(RECEPTION_PAGE_SIZE);
  await reception.nextPage.click();
  await expect(reception.cards).toHaveCount(1);
});

test('F-29 AC-1: domain.pages.desk bookings fit on one page', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
  await createStaysOnDays(api, frontDesk, {
    customerId: customer.id,
    days: listDays(RECEPTION_PAGE_SIZE),
  });
  await reception.open();
  await expect(reception.cards).toHaveCount(RECEPTION_PAGE_SIZE);
  await expect(reception.pager).toHaveCount(0);
});

test('F-29 AC-1: the bookings of another hotel are not listed @BKG-DESK-001', async ({
  api,
  made,
  frontDesk,
  otherDesk,
  reception,
}) => {
  const stay = { status: StoredStatus.Confirmed, fromToday: RECEPTION_NEAR_DAY, nights: 1 };
  const own = await createStayOfNewCustomer({ api, made }, frontDesk, stay);
  const foreign = await createStayOfNewCustomer({ api, made }, otherDesk, stay);
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.cards.first()).toContainText(own.lastName);
  await expect(reception.locateCard(foreign.lastName)).toHaveCount(0);
});

test('F-29 AC-1: every state the desk shows is listed', async ({
  api,
  made,
  frontDesk,
  reception,
}) => {
  const customer = await createNamedCustomer(api, made, { lastName: buildLetterToken() });
  for (const stay of DESK_STATE_STAYS)
    await createCustomerStay(api, frontDesk, { ...stay, customerId: customer.id });
  await reception.open();
  await expect(reception.count).toHaveText(buildBookingsCount(DESK_STATE_STAYS.length));
  await expect(reception.cards).toHaveCount(DESK_STATE_STAYS.length);
});
