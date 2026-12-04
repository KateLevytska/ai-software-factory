import { expect, test } from '../support/fixtures/notified.ts';
import { buildBookingsCount } from '../support/reception-texts.ts';
import { bookAtHotelOf } from '../support/notifications.ts';
import { createBrowserSession } from '../support/browser-session.ts';
import { NotifiedRole, readViewer } from '../support/notification-events.ts';
import { ReceptionPage } from './reception.page.ts';

const REFRESH_TIMEOUT_MS = 45_000;
const OPENED_PAGE_MARK = 'f28OpenedPage';

test("F-28 AC-4: a customer's new booking appears on the open /reception without reloading @BKG-DESK-001", async ({
  page,
  pair,
}) => {
  await createBrowserSession(page, readViewer(pair, NotifiedRole.Receptionist).session);
  const reception = new ReceptionPage(page);
  await reception.open();
  await expect(reception.empty).toBeVisible();
  await page.evaluate(mark => Object.assign(window, { [mark]: true }), OPENED_PAGE_MARK);
  await bookAtHotelOf(pair.api, pair);
  await expect(reception.cards).toHaveCount(1, { timeout: REFRESH_TIMEOUT_MS });
  await expect(reception.count).toHaveText(buildBookingsCount(1));
  await expect(reception.empty).toHaveCount(0);
  const stillOpened = await page.evaluate(
    mark => (window as unknown as Record<string, unknown>)[mark],
    OPENED_PAGE_MARK
  );
  expect(stillOpened).toBe(true);
});
