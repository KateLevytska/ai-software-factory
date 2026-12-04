import { mergeTests } from '@playwright/test';
import { expect, test as browser } from '../support/fixtures/browser.ts';
import { test as hotels } from '../support/fixtures/hotels.ts';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_HOTELS_LIST_PATH, ADMIN_HOTELS_NEW_ROUTE } from '../support/admin-hotels-texts.ts';
import { buildHotelPrefix, createHotel } from '../support/hotels.ts';
import { recordApiRequests } from '../support/network.ts';
import { AppRoute } from '../support/routes.ts';
import { AdminHotelsPage } from './admin-hotels.page.ts';
import { ShellPage } from './shell.page.ts';

const test = mergeTests(browser, hotels);

test('F-33 AC-3: while the hotels load the page shows a loading state and no hotel', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  await admin.showOnly(hotel.name);
  const release = await admin.holdNextListRequest();
  await admin.openAs({ api, made }, AccountRole.Admin);

  await expect(admin.loading).toBeVisible();
  await expect(admin.rows).toHaveCount(0);

  release();
  await expect(admin.locateRow(hotel.name)).toBeVisible();
  await expect(admin.loading).toBeHidden();
});

test('F-33 AC-3: with no hotel the page says there is none and offers «Додати»', async ({
  page,
  api,
  made,
}) => {
  const admin = new AdminHotelsPage(page);
  await admin.openAsAdminShowing({ api, made }, buildHotelPrefix());

  await expect(admin.emptyTitle).toBeVisible();
  await expect(admin.rows).toHaveCount(0);
  await expect(admin.pager).toHaveCount(0);
  await expect(admin.addLink).toHaveAttribute('href', ADMIN_HOTELS_NEW_ROUTE);
});

test('F-33 AC-3: a failed request shows a message and «Повторити», and no hotel', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  await admin.showOnly(hotel.name);
  await admin.failNextListRequest();
  await admin.openAs({ api, made }, AccountRole.Admin);

  await expect(admin.errorState).toBeVisible();
  await expect(admin.retry).toBeVisible();
  await expect(admin.rows).toHaveCount(0);
});

test('F-33 AC-3: «Повторити» asks again and the hotels appear', async ({
  page,
  api,
  made,
  desk,
}) => {
  const hotel = await createHotel(api, desk);
  const admin = new AdminHotelsPage(page);
  await admin.showOnly(hotel.name);
  await admin.failNextListRequest();
  await admin.openAs({ api, made }, AccountRole.Admin);
  await expect(admin.retry).toBeVisible();

  await admin.retry.click();

  await expect(admin.locateRow(hotel.name)).toBeVisible();
  await expect(admin.errorState).toBeHidden();
});

/** The area a person of the role is led to from the admin's page (F-02 AC-2). */
const LED_TO = [
  { role: AccountRole.Customer, area: AppRoute.Profile },
  { role: AccountRole.Receptionist, area: AppRoute.Reception },
] as const;

for (const row of LED_TO) {
  test(`F-33 AC-3: a ${row.role} opening /admin/hotels is led to ${row.area} and sees no hotels @BKG-AUTH-001`, async ({
    page,
    api,
    made,
  }) => {
    const shell = new ShellPage(page);
    const admin = new AdminHotelsPage(page);
    const requests = recordApiRequests(page);
    await admin.openAs({ api, made }, row.role);

    await expect(page).toHaveURL(row.area);
    await expect(shell.header).toBeVisible();
    await expect(admin.heading).toHaveCount(0);
    expect(requests.filter(request => request.path === ADMIN_HOTELS_LIST_PATH)).toEqual([]);
  });
}
