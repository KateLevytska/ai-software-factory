import { expect, test } from '../support/fixtures.ts';
import { ADMIN_TEXT, AdminPages } from './admin.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-11 AC-4: a hotel with nothing in the period says so and Download is off @BKG-RPT-001', async ({
  page,
  admin,
  hotel,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(admin);
  const pages = new AdminPages(page);
  await pages.openReports();
  await pages.buildHotelReport(hotel.name);
  await expect(page.getByText(ADMIN_TEXT.noData)).toBeVisible();
  await expect(page.getByRole('button', { name: ADMIN_TEXT.download })).toBeDisabled();
});
