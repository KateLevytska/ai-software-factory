import { expect, test } from '../support/fixtures/browser.ts';
import { AppRoute, ShellRoute } from '../support/routes.ts';
import { BOOKINGS_ITEM, Viewer, VIEWER_NAV, VIEWER_ROLE } from '../support/header-texts.ts';
import { HeaderPage } from './header.page.ts';

const VIEWERS = Object.values(Viewer);
const SIGNED_IN = [Viewer.Customer, Viewer.Receptionist, Viewer.Admin] as const;

for (const viewer of VIEWERS) {
  test(`F-15 AC-1: a ${viewer} is offered exactly ${VIEWER_NAV[viewer].map(item => item.name).join(', ')}`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[viewer], ShellRoute.Home);
    await expect(header.navLinks).toHaveText(VIEWER_NAV[viewer].map(item => item.name));
  });

  test(`F-15 AC-1: the menu items of a ${viewer} lead to their pages`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[viewer], ShellRoute.Home);
    await expect(header.navLinks).toHaveCount(VIEWER_NAV[viewer].length);
    await expect
      .poll(() => header.readNavHrefs())
      .toEqual(VIEWER_NAV[viewer].map(item => item.href));
  });
}

test('F-15 AC-1: a visitor sees «Увійти» leading to the sign-in page', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  await header.openAs({ api, made }, undefined, ShellRoute.Home);
  await expect(header.signInLink).toHaveAttribute('href', AppRoute.Login);
});

test('F-15 AC-1: a visitor has no user menu', async ({ page, api, made }) => {
  const header = new HeaderPage(page);
  await header.openAs({ api, made }, undefined, ShellRoute.Home);
  await expect(header.signInLink).toBeVisible();
  await expect(header.userButton).toHaveCount(0);
});

for (const viewer of SIGNED_IN) {
  test(`F-15 AC-1: a ${viewer} sees the user menu button instead of «Увійти»`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[viewer], ShellRoute.Home);
    await expect(header.userButton).toBeVisible();
    await expect(header.signInLink).toHaveCount(0);
  });
}

test('F-15 AC-1: a customer is not offered the bookings of the front desk @BKG-AUTH-001', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  await header.openAs({ api, made }, VIEWER_ROLE[Viewer.Customer], ShellRoute.Home);
  await expect(header.navLinks).toHaveCount(VIEWER_NAV[Viewer.Customer].length);
  await expect(header.navLinks.filter({ hasText: BOOKINGS_ITEM })).toHaveCount(0);
});

test('F-15 AC-1: an admin is offered no bookings', async ({ page, api, made }) => {
  const header = new HeaderPage(page);
  await header.openAs({ api, made }, VIEWER_ROLE[Viewer.Admin], ShellRoute.Home);
  await expect(header.navLinks).toHaveCount(VIEWER_NAV[Viewer.Admin].length);
  await expect(header.navLinks.filter({ hasText: BOOKINGS_ITEM })).toHaveCount(0);
});

test('F-15 AC-1: a receptionist is offered the bookings of the front desk', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  await header.openAs({ api, made }, VIEWER_ROLE[Viewer.Receptionist], ShellRoute.Home);
  await expect(header.navLinks.filter({ hasText: BOOKINGS_ITEM })).toHaveCount(1);
});

const CURRENT_ROWS = [
  { viewer: Viewer.Visitor, route: ShellRoute.Home, current: 'Головна' },
  { viewer: Viewer.Visitor, route: ShellRoute.Hotels, current: 'Готелі' },
  { viewer: Viewer.Customer, route: ShellRoute.Home, current: 'Головна' },
  { viewer: Viewer.Receptionist, route: AppRoute.Reception, current: BOOKINGS_ITEM },
  { viewer: Viewer.Admin, route: AppRoute.AdminHotels, current: 'Готелі й номери' },
  { viewer: Viewer.Admin, route: ShellRoute.AdminStaff, current: 'Співробітники' },
  { viewer: Viewer.Admin, route: ShellRoute.AdminReports, current: 'Звіти' },
] as const;

for (const row of CURRENT_ROWS) {
  test(`F-15 AC-1: for a ${row.viewer} on ${row.route} only «${row.current}» is marked as the current item`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.openAs({ api, made }, VIEWER_ROLE[row.viewer], row.route);
    await expect(page).toHaveURL(row.route);
    await expect.poll(() => header.readCurrentItems()).toEqual([row.current]);
  });
}
