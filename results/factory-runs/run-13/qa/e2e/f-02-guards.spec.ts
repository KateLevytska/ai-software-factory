import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { AppRoute, buildLoginUrl } from '../support/routes.ts';

const GUARDED_ROUTES = [AppRoute.Profile, AppRoute.Reception, AppRoute.AdminHotels] as const;

for (const route of GUARDED_ROUTES) {
  test(`F-02 AC-1: ${route} without a session leads to /login with the return path`, async ({
    page,
  }) => {
    await page.goto(route);
    await expect(page).toHaveURL(buildLoginUrl(route));
  });
}

const OWN_AREA: Record<AccountRole, AppRoute> = {
  [AccountRole.Customer]: AppRoute.Profile,
  [AccountRole.Receptionist]: AppRoute.Reception,
  [AccountRole.Admin]: AppRoute.AdminHotels,
};

/** A page of another role, which leads the user to their own area. */
const OTHER_ROLE_PAGES = [
  { role: AccountRole.Customer, route: AppRoute.Reception },
  { role: AccountRole.Customer, route: AppRoute.AdminHotels },
  { role: AccountRole.Receptionist, route: AppRoute.AdminHotels },
  { role: AccountRole.Admin, route: AppRoute.Reception },
] as const;

for (const row of OTHER_ROLE_PAGES) {
  test(`F-02 AC-2: a ${row.role} opening ${row.route} is led to ${OWN_AREA[row.role]} @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    await createBrowserUserSession({ page, api, made }, row.role);
    await page.goto(row.route);
    await expect(page).toHaveURL(OWN_AREA[row.role]);
  });
}

const AUTH_PAGES = [AppRoute.Login, AppRoute.Register] as const;

for (const role of Object.values(AccountRole)) {
  for (const route of AUTH_PAGES) {
    test(`F-02 AC-2: a ${role} opening ${route} is led to ${OWN_AREA[role]}`, async ({
      page,
      api,
      made,
    }) => {
      await createBrowserUserSession({ page, api, made }, role);
      await page.goto(route);
      await expect(page).toHaveURL(OWN_AREA[role]);
    });
  }

  test(`F-02 AC-2: a ${role} opening their own area ${OWN_AREA[role]} stays there`, async ({
    page,
    api,
    made,
  }) => {
    await createBrowserUserSession({ page, api, made }, role);
    await page.goto(OWN_AREA[role]);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page).toHaveURL(OWN_AREA[role]);
  });
}
