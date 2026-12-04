import { expect } from '@playwright/test';
import { AccountRole, createTestUser } from '../support/accounts.ts';
import { keepSignedInUser } from '../support/browser-session.ts';
import { test } from '../support/fixtures/room-booking.ts';
import { recordApiRequests } from '../support/network.ts';
import { buildRegistration, readRegistrationCode } from '../support/registration.ts';
import { AppRoute, buildLoginUrl, ShellRoute } from '../support/routes.ts';
import {
  buildHotelPath,
  buildRoomStay,
  listBookingPosts,
  ROOM_GUESTS,
} from '../support/room-booking.ts';
import { BOOKING_TEXT } from '../support/room-booking-texts.ts';
import { CodeStepPage } from './code-step.page.ts';
import { RegisterPage } from './register.page.ts';
import { RoomBookingPage } from './room-booking.page.ts';
import { SignInPage } from './sign-in.page.ts';

const CHOICES = [BOOKING_TEXT.signIn, BOOKING_TEXT.register, BOOKING_TEXT.home];

for (const name of CHOICES) {
  test(`F-22 AC-2: a visitor who books sees «${name}» in the sign-in question`, async ({
    page,
    stayRoom,
  }) => {
    const view = new RoomBookingPage(page);
    await view.openSignInQuestion(stayRoom, buildRoomStay(stayRoom));

    await expect(view.dialog).toHaveAccessibleName(BOOKING_TEXT.signInTitle);
    await expect(view.dialog.getByRole('link', { name })).toBeVisible();
  });
}

test('F-22 AC-2: a visitor who books sends no booking', async ({ page, stayRoom }) => {
  const requests = recordApiRequests(page);
  const view = new RoomBookingPage(page);
  await view.openSignInQuestion(stayRoom, buildRoomStay(stayRoom));

  expect(listBookingPosts(requests)).toEqual([]);
});

test('F-22 AC-2: «Увійти» and «Зареєструватися» carry the return path of this hotel, dates and guests', async ({
  page,
  stayRoom,
}) => {
  const path = buildHotelPath(stayRoom.hotel.id, buildRoomStay(stayRoom), ROOM_GUESTS);
  const view = new RoomBookingPage(page);
  await view.openSignInQuestion(stayRoom, buildRoomStay(stayRoom));

  await expect(view.signInLink).toHaveAttribute('href', buildLoginUrl(path));
  await expect(view.registerLink).toHaveAttribute(
    'href',
    `${AppRoute.Register}?returnUrl=${encodeURIComponent(path)}`
  );
});

test('F-22 AC-2: «Головна» leads home', async ({ page, stayRoom }) => {
  const view = new RoomBookingPage(page);
  await view.openSignInQuestion(stayRoom, buildRoomStay(stayRoom));
  await view.homeLink.click();

  await expect(page).toHaveURL(ShellRoute.Home);
});

test('F-22 AC-2: after signing in the person is on the same hotel with the same dates and guests', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const stay = buildRoomStay(stayRoom);
  const view = new RoomBookingPage(page);
  await view.open(stayRoom.hotel.id, stay, ROOM_GUESTS);
  const datesBefore = await view.dates.inputValue();
  await view.openSignInQuestion(stayRoom, stay);
  await view.signInLink.click();
  await new SignInPage(page).signIn(
    await createTestUser(api, made, { role: AccountRole.Customer })
  );

  await expect(page).toHaveURL(buildHotelPath(stayRoom.hotel.id, stay, ROOM_GUESTS));
  await expect(view.dates).toHaveValue(datesBefore);
  await expect(view.guests.getByRole('status')).toHaveText(`${ROOM_GUESTS} гості`);
  await expect(view.locateCardAction(stayRoom.room.name)).toBeVisible();
});

test('F-22 AC-2: after registering the person is on the same hotel with the same dates and guests', async ({
  page,
  api,
  made,
  stayRoom,
}) => {
  const stay = buildRoomStay(stayRoom);
  const view = new RoomBookingPage(page);
  await view.open(stayRoom.hotel.id, stay, ROOM_GUESTS);
  const datesBefore = await view.dates.inputValue();
  await view.openSignInQuestion(stayRoom, stay);
  await view.registerLink.click();
  const registration = buildRegistration();
  await new RegisterPage(page).register(registration);
  const codeStep = new CodeStepPage(page);
  await codeStep.waitToOpen();
  await codeStep.enterCode(await readRegistrationCode(api, registration.email));

  await expect(page).toHaveURL(buildHotelPath(stayRoom.hotel.id, stay, ROOM_GUESTS));
  await expect(view.dates).toHaveValue(datesBefore);
  await expect(view.guests.getByRole('status')).toHaveText(`${ROOM_GUESTS} гості`);
  await keepSignedInUser(page, made);
});
