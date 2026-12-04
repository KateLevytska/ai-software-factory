import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole } from '../support/accounts.ts';
import { readStoredSession } from '../support/browser-session.ts';
import { buildPersonName, ROLE_WORD } from '../support/header-texts.ts';
import { buildLetterToken } from '../support/hotels.ts';
import { HttpStatus } from '../support/http.ts';
import { ProfileField, sendProfileUpdate } from '../support/profile.ts';
import { AppRoute } from '../support/routes.ts';
import { HeaderPage } from './header.page.ts';

const ROLES = Object.values(AccountRole);

for (const role of ROLES) {
  test(`F-15 AC-2: the user menu of a ${role} shows the first and last name with the role in brackets`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    const name = buildPersonName(buildLetterToken());
    await header.signInAs({ api, made }, { role, ...name });
    await header.openUserMenu();
    await expect(
      header.locateMenuLine(`${name.firstName} ${name.lastName} (${ROLE_WORD[role]})`)
    ).toBeVisible();
  });

  test(`F-15 AC-2: the user menu of a ${role} shows their e-mail`, async ({ page, api, made }) => {
    const header = new HeaderPage(page);
    const user = await header.signInAs({ api, made }, { role });
    await header.openUserMenu();
    await expect(header.locateMenuLine(user.email)).toBeVisible();
  });

  test(`F-15 AC-2: the user menu of a ${role} offers «Мій профіль», which opens the profile`, async ({
    page,
    api,
    made,
  }) => {
    const header = new HeaderPage(page);
    await header.signInAs({ api, made }, { role });
    await header.openUserMenu();
    await header.profileItem.click();
    await expect(page).toHaveURL(AppRoute.Profile);
  });

  test(`F-15 AC-2: the user menu of a ${role} offers «Вийти»`, async ({ page, api, made }) => {
    const header = new HeaderPage(page);
    await header.signInAs({ api, made }, { role });
    await header.openUserMenu();
    await expect(header.signOutItem).toBeVisible();
  });
}

test('F-15 AC-2: the name in the menu is the one GET /me answers, not the one kept at sign-in', async ({
  page,
  api,
  made,
}) => {
  const header = new HeaderPage(page);
  const before = buildPersonName(buildLetterToken());
  const after = buildPersonName(buildLetterToken());
  await header.signInAs({ api, made }, { role: AccountRole.Customer, ...before });
  const session = await readStoredSession(page);
  const update = await sendProfileUpdate(api, session?.accessToken, {
    [ProfileField.FirstName]: after.firstName,
    [ProfileField.LastName]: after.lastName,
    [ProfileField.Phone]: null,
  });
  expect(update.status()).toBe(HttpStatus.Ok);
  await page.reload();
  await header.openUserMenu();
  await expect(
    header.locateMenuLine(
      `${after.firstName} ${after.lastName} (${ROLE_WORD[AccountRole.Customer]})`
    )
  ).toBeVisible();
  await expect(header.locateMenuLine(new RegExp(before.firstName))).toHaveCount(0);
});
