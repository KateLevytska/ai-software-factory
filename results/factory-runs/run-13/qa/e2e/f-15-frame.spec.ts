import { expect, test } from '../support/fixtures/browser.ts';
import { Viewer, VIEWER_ROLE } from '../support/header-texts.ts';
import { AppRoute, ShellRoute } from '../support/routes.ts';
import { UNKNOWN_ROUTE } from '../support/shell-texts.ts';
import { HeaderPage } from './header.page.ts';
import { SignInPage } from './sign-in.page.ts';

const FRAMED_PAGES = [
  { viewer: Viewer.Visitor, route: ShellRoute.Home },
  { viewer: Viewer.Visitor, route: ShellRoute.Hotels },
  { viewer: Viewer.Visitor, route: UNKNOWN_ROUTE },
  { viewer: Viewer.Customer, route: AppRoute.Profile },
  { viewer: Viewer.Receptionist, route: AppRoute.Reception },
  { viewer: Viewer.Admin, route: AppRoute.AdminHotels },
  { viewer: Viewer.Admin, route: ShellRoute.AdminStaff },
  { viewer: Viewer.Admin, route: ShellRoute.AdminReports },
] as const;

for (const row of FRAMED_PAGES) {
  test(`F-15 AC-4: ${row.route} of a ${row.viewer} has the header`, async ({ page, api, made }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[row.viewer], row.route);
    await expect(page).toHaveURL(row.route);
    await expect(header.header).toBeVisible();
  });

  test(`F-15 AC-4: ${row.route} of a ${row.viewer} has the footer`, async ({ page, api, made }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[row.viewer], row.route);
    await expect(page).toHaveURL(row.route);
    await expect(header.footer).toBeVisible();
  });
}

test('F-15 AC-4: the sign-in page has neither the header nor the footer', async ({ page }) => {
  const header = new HeaderPage(page);
  await new SignInPage(page).open();
  await expect(header.header).toHaveCount(0);
  await expect(header.footer).toHaveCount(0);
});

test('F-15 AC-4: the registration page has neither the header nor the footer', async ({ page }) => {
  const header = new HeaderPage(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.openRegistration();
  await expect(header.header).toHaveCount(0);
  await expect(header.footer).toHaveCount(0);
});
