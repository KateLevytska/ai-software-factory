import { expect, test } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import { SHELL_TEXT, UNKNOWN_ROUTE } from '../support/shell-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

test('F-01 AC-4: the page declares the language of identity.locale', async ({ page }) => {
  await new ShellPage(page).open(UNKNOWN_ROUTE);
  await expect(page.locator('html')).toHaveAttribute('lang', PRODUCT_CONFIG.identity.locale);
});

test('F-01 AC-4: the not-found page is written in the language of identity.locale', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.heading).toHaveText(SHELL_TEXT.notFoundHeading);
  await expect(shell.main.getByText(SHELL_TEXT.notFoundHint)).toBeVisible();
  await expect(shell.homeLinkInPage).toHaveText(SHELL_TEXT.home);
});

test('F-01 AC-4: the wide header is written in the language of identity.locale', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Desktop);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.mainMenu).toBeVisible();
  await expect(shell.mainMenu.getByRole('link', { name: SHELL_TEXT.home })).toHaveText(
    SHELL_TEXT.home
  );
  await expect(shell.signInLink).toHaveText(SHELL_TEXT.signIn);
});

test('F-01 AC-4: the narrow header and its menu are written in the language of identity.locale', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await shell.openMenu();
  await expect(shell.closeMenuButton).toBeVisible();
  await expect(shell.drawer.getByRole('link', { name: SHELL_TEXT.home })).toHaveText(
    SHELL_TEXT.home
  );
  await expect(shell.drawer.getByRole('link', { name: SHELL_TEXT.signIn })).toHaveText(
    SHELL_TEXT.signIn
  );
});
