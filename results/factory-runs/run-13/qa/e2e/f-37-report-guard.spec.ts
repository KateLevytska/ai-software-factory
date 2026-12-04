import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { REPORTS_API_PATH } from '../support/admin-reports-texts.ts';
import { recordApiRequests } from '../support/network.ts';
import { AppRoute } from '../support/routes.ts';
import { AdminReportsPage } from './admin-reports.page.ts';
import { ShellPage } from './shell.page.ts';

const REPORTS_LED_TO = [
  { role: AccountRole.Customer, area: AppRoute.Profile },
  { role: AccountRole.Receptionist, area: AppRoute.Reception },
] as const;

for (const row of REPORTS_LED_TO) {
  test(`F-37 AC-5: a ${row.role} opening /admin/reports is led to ${row.area} and sees no reports @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    const shell = new ShellPage(page);
    const reports = new AdminReportsPage(page);
    const requests = recordApiRequests(page);
    await reports.openAs({ api, made }, row.role);

    await expect(page).toHaveURL(row.area);
    await expect(shell.header).toBeVisible();
    await expect(reports.heading).toHaveCount(0);
    expect(requests.filter(request => request.path.startsWith(REPORTS_API_PATH))).toEqual([]);
  });
}
