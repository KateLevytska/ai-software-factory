import { expect, test } from '../support/fixtures/browser.ts';
import { AccountRole, createTestUser, joinEmail } from '../support/accounts.ts';
import { expectFitsWindowWidth } from '../support/layout.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { lockSignInRequests } from '../support/sign-in.ts';
import { SIGN_IN_ALERT } from '../support/sign-in-texts.ts';
import { REGISTER_TEXT } from '../support/register-texts.ts';
import { ALL_VIEWPORTS, setViewport } from '../support/viewports.ts';
import { HeaderPage } from './header.page.ts';
import { SignInPage } from './sign-in.page.ts';

// The two states of the form that fail a sign-in (the alerts) share the address's failure count with
// the whole suite, so the layout of the wrong-credentials alert is checked in f-14-sign-in.spec.ts, which runs its tests one by one.

test('F-14 AC-4: /login has no header', async ({ page }) => {
  await new SignInPage(page).open();
  await expect(new HeaderPage(page).header).toHaveCount(0);
});

test('F-14 AC-4: /login has no footer', async ({ page }) => {
  await new SignInPage(page).open();
  await expect(new HeaderPage(page).footer).toHaveCount(0);
});

for (const width of ALL_VIEWPORTS) {
  test(`F-14 AC-5: the empty form does not scroll sideways at ${width} px`, async ({ page }) => {
    await setViewport(page, width);
    await new SignInPage(page).open();

    await expectFitsWindowWidth(page, width);
  });

  test(`F-14 AC-5: the form with both fields in error does not scroll sideways at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.enterFields(joinEmail('guest', 'hotel'), 'weak');
    await expect(signIn.locateAlert(REGISTER_TEXT.emailInvalid)).toBeVisible();

    await expectFitsWindowWidth(page, width);
  });
}

for (const width of ALL_VIEWPORTS) {
  test(`F-14 AC-5: the form with the lock alert does not scroll sideways at ${width} px`, async ({
    page,
    api,
    made,
  }) => {
    const user = await createTestUser(api, made, { role: AccountRole.Customer });
    await lockSignInRequests(page, PRODUCT_CONFIG.security.lockout.minutes);
    await setViewport(page, width);
    const signIn = new SignInPage(page);
    await signIn.open();
    await signIn.signIn(user);
    await expect(signIn.locateAlert(SIGN_IN_ALERT.locked)).toBeVisible();

    await expectFitsWindowWidth(page, width);
  });
}
