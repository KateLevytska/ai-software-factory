import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { recordApiRequests } from '../support/network.ts';
import { MORE_THAN_A_POLL_MS, NOTIFICATIONS_PATH } from '../support/notification-browser.ts';
import { NotificationsPage } from './notifications.page.ts';

interface NoBellRow {
  name: string;
  role: AccountRole | undefined;
}

const NO_BELL_ROWS: NoBellRow[] = [
  { name: 'a visitor', role: undefined },
  { name: 'an admin', role: AccountRole.Admin },
];

for (const row of NO_BELL_ROWS) {
  test(`F-28 AC-5: ${row.name} sees no bell @BKG-NTF-001`, async ({ page, api, made }) => {
    if (row.role) await createBrowserUserSession({ page, api, made }, row.role);
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header.getByRole('navigation')).toBeVisible();
    await expect(new NotificationsPage(page).bell).toHaveCount(0);
  });

  test(`F-28 AC-5: the client of ${row.name} sends no request to /notifications @BKG-NTF-001`, async ({
    page,
    api,
    made,
  }) => {
    await page.clock.install();
    const requests = recordApiRequests(page);
    if (row.role) await createBrowserUserSession({ page, api, made }, row.role);
    await page.goto('/');
    await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible();
    await page.clock.runFor(MORE_THAN_A_POLL_MS);
    await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible();
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.filter(request => request.path.startsWith(NOTIFICATIONS_PATH))).toEqual([]);
  });
}
