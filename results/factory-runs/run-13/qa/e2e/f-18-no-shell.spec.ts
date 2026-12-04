import { expect, test } from '../support/fixtures/browser.ts';
import { AppRoute } from '../support/routes.ts';
import { HeaderPage } from './header.page.ts';
import { SignInPage } from './sign-in.page.ts';

test('F-15 AC-4: the invitation page, opened from the sign-in page, has no header', async ({
  page,
}) => {
  const header = new HeaderPage(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.openInvitation();
  await expect(header.header).toHaveCount(0);
});

test('F-15 AC-4: the invitation page, opened from the sign-in page, has no footer', async ({
  page,
}) => {
  const header = new HeaderPage(page);
  const signIn = new SignInPage(page);
  await signIn.open();
  await signIn.openInvitation();
  await expect(header.footer).toHaveCount(0);
});

test('F-15 AC-4: the password reset page has no header', async ({ page }) => {
  const header = new HeaderPage(page);
  await page.goto(AppRoute.Reset);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(header.header).toHaveCount(0);
});

test('F-15 AC-4: the password reset page has no footer', async ({ page }) => {
  const header = new HeaderPage(page);
  await page.goto(AppRoute.Reset);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(header.footer).toHaveCount(0);
});
