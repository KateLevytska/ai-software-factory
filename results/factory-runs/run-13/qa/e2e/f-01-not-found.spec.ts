import { expect, test } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { SHELL_TEXT, UNKNOWN_ROUTES } from '../support/shell-texts.ts';

for (const route of UNKNOWN_ROUTES) {
  test(`F-01 AC-3: ${route} says the page was not found in one level-1 heading`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    await expect(shell.heading).toHaveCount(1);
    await expect(shell.heading).toHaveText(SHELL_TEXT.notFoundHeading);
    await expect(shell.main.getByText(SHELL_TEXT.notFoundHint)).toBeVisible();
  });

  test(`F-01 AC-3: ${route} offers a link to /`, async ({ page }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    await expect(shell.homeLinkInPage).toHaveAttribute('href', '/');
  });

  test(`F-01 AC-3: the link of ${route} leads to /`, async ({ page }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    expect(new URL(page.url()).pathname).toBe(route);
    await shell.homeLinkInPage.click();
    await expect(page).toHaveURL(url => url.pathname === '/');
  });
}
