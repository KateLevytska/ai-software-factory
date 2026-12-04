import { expect, mergeTests } from '@playwright/test';
import {
  AccountRole,
  AccountStatus,
  createTestUser,
  generateEmail,
  readSession,
} from '../support/accounts.ts';
import { createBrowserSession, createBrowserUserSession } from '../support/browser-session.ts';
import { test as browser } from '../support/fixtures/browser.ts';
import { test as rooms } from '../support/fixtures/rooms.ts';
import { createOwnedHotel } from '../support/hotels.ts';
import { readBaseOrigin } from '../support/network.ts';
import { AppRoute, buildLoginUrl } from '../support/routes.ts';
import { StaffAction } from '../support/staff-status.ts';
import { ACTION_WORDS, STATUS_WORD } from '../support/staff-texts.ts';
import { buildInvitationAcceptance } from '../support/staff.ts';
import { AdminStaffPage } from './admin-staff.page.ts';
import { InvitationPage } from './invitation.page.ts';
import { SignInPage } from './sign-in.page.ts';

const test = mergeTests(browser, rooms);

test('Q-04 AC-2: an admin adds a receptionist who accepts the invitation and lands on the front desk @BKG-STAFF-001', async ({
  page,
  api,
  made,
  admin,
  browser: chromium,
}) => {
  const hotel = await createOwnedHotel(admin, made);
  const email = generateEmail();
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);
  const staff = new AdminStaffPage(page);
  await staff.open();
  await staff.addReceptionist(email, hotel.name);
  await staff.expectStatus(email, STATUS_WORD[AccountStatus.Invited]);

  const invited = await chromium.newContext({ baseURL: readBaseOrigin() });
  const invitedPage = await invited.newPage();
  const invitation = new InvitationPage(invitedPage);
  await invitation.open();
  await invitation.accept(await buildInvitationAcceptance(api, email));
  await expect(invitedPage).toHaveURL(AppRoute.Reception);
  await invited.close();
});

test('Q-04 AC-4: a blocked receptionist is led to sign-in and refused there; after unblocking they sign in @BKG-STAFF-001', async ({
  page,
  api,
  made,
  admin,
  browser: chromium,
}) => {
  test.setTimeout(120_000);
  const receptionist = await createTestUser(api, made, {
    role: AccountRole.Receptionist,
    status: AccountStatus.Active,
  });
  await createOwnedHotel(admin, made, { receptionistIds: [receptionist.id] });
  await createBrowserUserSession({ page, api, made }, AccountRole.Admin);

  const desk = await chromium.newContext({ baseURL: readBaseOrigin() });
  const deskPage = await desk.newPage();
  await createBrowserSession(deskPage, readSession(receptionist));
  await deskPage.goto(AppRoute.Reception);
  await expect(deskPage).toHaveURL(AppRoute.Reception);

  const staff = new AdminStaffPage(page);
  await staff.open();
  await staff.changeStatus(receptionist.email, ACTION_WORDS[StaffAction.Block].button);
  await staff.expectStatus(receptionist.email, STATUS_WORD[AccountStatus.Blocked]);

  await deskPage.reload();
  await expect(deskPage).toHaveURL(buildLoginUrl(AppRoute.Reception));
  const signIn = new SignInPage(deskPage);
  await signIn.signIn(receptionist);
  await expect(deskPage.getByRole('alert')).toBeVisible();
  await expect(deskPage).toHaveURL(new RegExp(`^[^?]*${AppRoute.Login}`));

  await staff.changeStatus(receptionist.email, ACTION_WORDS[StaffAction.Unblock].button);
  await signIn.signIn(receptionist);
  await signIn.waitToLeave();
  await expect(deskPage).toHaveURL(AppRoute.Reception);
  await desk.close();
});
