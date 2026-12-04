import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { recordApiRequests } from '../support/network.ts';
import { AppRoute } from '../support/routes.ts';

const OTHER_ROLES = [
  { role: AccountRole.Customer, area: AppRoute.Profile },
  { role: AccountRole.Admin, area: AppRoute.AdminHotels },
] as const;

for (const row of OTHER_ROLES) {
  test(`F-29 AC-5: a ${row.role} opening /reception is led to ${row.area} and the desk's list is never requested @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    const requests = recordApiRequests(page);
    await createBrowserUserSession({ page, api, made }, row.role);
    await page.goto(AppRoute.Reception);
    await expect(page).toHaveURL(row.area);
    await expect(page.getByRole('banner')).toBeVisible();
    expect(requests.filter(request => request.path.startsWith('/desk/'))).toEqual([]);
  });
}
