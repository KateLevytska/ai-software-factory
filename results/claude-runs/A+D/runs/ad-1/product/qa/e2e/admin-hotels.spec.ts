import { buildHotelName } from '../support/catalog.ts';
import { expect, test } from '../support/fixtures.ts';
import { ADMIN_TEXT, AdminPages } from './admin.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-09 AC-1: an admin adds a hotel and its page opens for the rooms @BKG-RES-003', async ({
  page,
  admin,
  made,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(admin);
  const pages = new AdminPages(page);
  await pages.openHotels();
  const name = buildHotelName();
  await pages.addHotel({ name, city: 'QA Полтава' });
  await expect(page.getByText(ADMIN_TEXT.created)).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/hotels\/[0-9a-f-]{36}$/);
  made.hotelIds.push(new URL(page.url()).pathname.split('/').at(-1) ?? '');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
});
