import { expect, mergeTests } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { AREA_OF_ROLE, type PageVisit } from '../support/admin-journey.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { createRoom } from '../support/hotels.ts';
import { readLayoutWidths } from '../support/layout.ts';
import { recordApiRequests } from '../support/network.ts';
import { ShellRoute } from '../support/routes.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { ShellPage } from './shell.page.ts';

const test = mergeTests(browser, rooms);

const STAFF_API_PATH = '/admin/staff';
const REPORTS_PAGE_API_PATH = '/admin/reports';

/** The admin's page a person of another role opens: they are led to their own area and the page asks nothing. */
async function expectLedAway(
  visit: PageVisit,
  guarded: { route: string; apiPath: string },
  row: { role: AccountRole; area: string }
): Promise<void> {
  const requests = recordApiRequests(visit.page);
  await createBrowserUserSession(visit, row.role);
  await visit.page.goto(guarded.route);

  await expect(visit.page).toHaveURL(row.area);
  await expect(new ShellPage(visit.page).header).toBeVisible();
  expect(requests.filter(request => request.path.startsWith(guarded.apiPath))).toEqual([]);
}

for (const row of AREA_OF_ROLE) {
  test(`F-36 AC-5: a ${row.role} opening ${ShellRoute.AdminStaff} is led to ${row.area} and the page asks nothing @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    await expectLedAway(
      { page, api, made },
      { route: ShellRoute.AdminStaff, apiPath: STAFF_API_PATH },
      row
    );
  });

  test(`F-37 AC-5: a ${row.role} opening ${ShellRoute.AdminReports} is led to ${row.area} and the page asks nothing @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    await expectLedAway(
      { page, api, made },
      { route: ShellRoute.AdminReports, apiPath: REPORTS_PAGE_API_PATH },
      row
    );
  });
}

interface PageIds {
  hotelId: string;
  roomId: string;
}

/** An admin opens the page at the width: its heading shows and the page does not scroll sideways. */
async function expectAdminPageFitsWidth(
  fixtures: { visit: PageVisit; ids: PageIds },
  route: (ids: PageIds) => string,
  width: number
): Promise<void> {
  const { page } = fixtures.visit;
  await createBrowserUserSession(fixtures.visit, AccountRole.Admin);
  await setViewport(page, width);
  await page.goto(route(fixtures.ids));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const widths = await readLayoutWidths(page);
  expect(widths.innerWidth).toBe(width);
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.innerWidth);
}

const HOTEL_FORM_PAGES = [
  { name: 'the new hotel form', route: () => '/admin/hotels/new' },
  { name: 'the form of a hotel', route: (ids: PageIds) => `/admin/hotels/${ids.hotelId}` },
];

const ROOMS_PAGES = [
  { name: 'the rooms of a hotel', route: (ids: PageIds) => `/admin/hotels/${ids.hotelId}/rooms` },
  {
    name: 'the new room form',
    route: (ids: PageIds) => `/admin/hotels/${ids.hotelId}/rooms/new`,
  },
  { name: 'the change form of a room', route: (ids: PageIds) => `/admin/rooms/${ids.roomId}` },
];

for (const width of ALL_VIEWPORTS) {
  for (const row of HOTEL_FORM_PAGES) {
    test(`F-34 AC-6: ${row.name} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      admin,
      hotel,
    }) => {
      const room = await createRoom(admin, hotel.id);
      await expectAdminPageFitsWidth(
        { visit: { page, api, made }, ids: { hotelId: hotel.id, roomId: room.id } },
        row.route,
        width
      );
    });
  }

  for (const row of ROOMS_PAGES) {
    test(`F-35 AC-6: ${row.name} does not scroll sideways at ${width} px`, async ({
      page,
      api,
      made,
      admin,
      hotel,
    }) => {
      const room = await createRoom(admin, hotel.id);
      await expectAdminPageFitsWidth(
        { visit: { page, api, made }, ids: { hotelId: hotel.id, roomId: room.id } },
        row.route,
        width
      );
    });
  }

  test(`F-36 AC-6: the staff page does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    await expectAdminPageFitsWidth(
      { visit: { page, api, made }, ids: { hotelId: '', roomId: '' } },
      () => ShellRoute.AdminStaff,
      width
    );
  });

  test(`F-37 AC-6: the reports page does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    await expectAdminPageFitsWidth(
      { visit: { page, api, made }, ids: { hotelId: '', roomId: '' } },
      () => ShellRoute.AdminReports,
      width
    );
  });
}
