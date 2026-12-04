import { buildAuthHeader, buildEmail } from '../support/accounts.ts';
import { type Listed, readBody } from '../support/body.ts';
import { expect, test } from '../support/fixtures.ts';
import { ADMIN_TEXT, AdminPages } from './admin.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-10 AC-2: an admin invites a receptionist of a hotel @BKG-STAFF-001', async ({
  page,
  api,
  admin,
  made,
  hotel,
}) => {
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.signIn(admin);
  const pages = new AdminPages(page);
  await pages.openStaff();
  const email = buildEmail();
  await pages.sendInvitation(email, hotel.name);
  await expect(page.getByText(ADMIN_TEXT.invited)).toBeVisible();
  await expect(pages.findStaffRow(email).getByText(ADMIN_TEXT.invitedState)).toBeVisible();
  const staff = await api.get('admin/staff', { headers: buildAuthHeader(admin) });
  expect(staff.status()).toBe(200);
  const member = (await readBody<Listed>(staff)).items.find(item => item['email'] === email);
  made.userIds.push(String(member?.['id']));
  expect(member).toMatchObject({ hotelId: hotel.id, status: 'INVITED' });
});
