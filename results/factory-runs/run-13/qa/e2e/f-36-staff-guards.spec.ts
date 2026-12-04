import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { recordApiRequests } from '../support/network.ts';
import { AppRoute, ShellRoute } from '../support/routes.ts';
import { STAFF_LIST_PATH, STAFF_TEXT } from '../support/staff-texts.ts';

/** The area a person of the role is led to from the admin's staff page (F-02 AC-2). */
const STAFF_GUARDED_ROLES = [
  { role: AccountRole.Customer, area: AppRoute.Profile },
  { role: AccountRole.Receptionist, area: AppRoute.Reception },
] as const;

for (const row of STAFF_GUARDED_ROLES) {
  test(`F-36 AC-5: a ${row.role} opening /admin/staff is led to ${row.area} and sees no staff @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    const requests = recordApiRequests(page);
    await createBrowserUserSession({ page, api, made }, row.role);

    await page.goto(ShellRoute.AdminStaff);

    await expect(page).toHaveURL(row.area);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: STAFF_TEXT.heading })).toHaveCount(0);
    expect(requests.filter(request => request.path === STAFF_LIST_PATH)).toEqual([]);
  });
}
