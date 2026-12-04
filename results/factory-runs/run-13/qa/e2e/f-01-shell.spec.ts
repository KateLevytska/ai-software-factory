import { expect, test } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { readCurrentYear } from '../support/dates.ts';
import { readEdges, scrollToEnd } from '../support/layout.ts';
import {
  buildCopyright,
  SHELL_TEXT,
  UNKNOWN_ROUTE,
  UNKNOWN_ROUTES,
} from '../support/shell-texts.ts';
import { SHORT_VIEWPORT_HEIGHT_PX, setViewport, Viewport } from '../support/viewports.ts';

const CENTRE_TOLERANCE_PX = 24;

for (const route of UNKNOWN_ROUTES) {
  test(`F-01 AC-2: ${route} has a header with the logo linking to /`, async ({ page }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    await expect(shell.header).toBeVisible();
    await expect(shell.headerLogoLink).toHaveAttribute('href', '/');
    await expect(
      shell.headerLogoLink.getByRole('img', { name: SHELL_TEXT.productName })
    ).toBeVisible();
  });

  test(`F-01 AC-2: ${route} has a footer with the logo linking to /`, async ({ page }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    await expect(shell.footerLogoLink).toHaveAttribute('href', '/');
    await expect(
      shell.footerLogoLink.getByRole('img', { name: SHELL_TEXT.productName })
    ).toBeVisible();
  });

  test(`F-01 AC-2: ${route} has a footer with the copyright, the year and the product's name`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await shell.open(route);
    await expect(shell.footer.getByText(buildCopyright(readCurrentYear()))).toBeVisible();
  });
}

test('F-01 AC-2: the header stays at the top of the window when the page is scrolled', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Desktop, SHORT_VIEWPORT_HEIGHT_PX);
  await shell.open(UNKNOWN_ROUTE);
  await expect.poll(() => scrollToEnd(page)).toBeGreaterThan(0);
  await expect(shell.footer).toBeInViewport();
  await expect(shell.header).toBeInViewport();
  expect((await readEdges(shell.header)).top).toBe(0);
});

test('F-01 AC-2: on a wide screen the header has the menu with a link to the home page', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Desktop);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.mainMenu.getByRole('link', { name: SHELL_TEXT.home })).toHaveAttribute(
    'href',
    '/'
  );
  await expect(shell.header.getByRole('link', { name: SHELL_TEXT.signIn })).toHaveAttribute(
    'href',
    '/login'
  );
  await expect(shell.openMenuButton).toBeHidden();
});

test('F-01 AC-2: on a narrow screen the menu is behind a button that opens it', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.mainMenu).toBeHidden();
  await shell.openMenu();
  await expect(shell.mainMenu.getByRole('link', { name: SHELL_TEXT.home })).toHaveAttribute(
    'href',
    '/'
  );
  await expect(shell.drawer.getByRole('link', { name: SHELL_TEXT.signIn })).toHaveAttribute(
    'href',
    '/login'
  );
});

test('F-01 AC-2: on a narrow screen the opened menu closes with its button', async ({ page }) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await shell.openMenu();
  await shell.closeMenu();
  await expect(shell.mainMenu).toBeHidden();
});

for (const width of [Viewport.Mobile, Viewport.Desktop]) {
  test(`F-01 AC-2: at ${width} px a short page reaches the footer: the footer ends at the window's bottom`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await setViewport(page, width);
    await shell.open(UNKNOWN_ROUTE);
    await expect(shell.footer).toBeVisible();
    expect((await readEdges(shell.footer)).bottom).toBe(page.viewportSize()?.height);
  });

  test(`F-01 AC-2: at ${width} px the page's content lies between the header and the footer, centred in the space`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await setViewport(page, width);
    await shell.open(UNKNOWN_ROUTE);
    await expect(shell.homeLinkInPage).toBeVisible();
    const header = await readEdges(shell.header);
    const footer = await readEdges(shell.footer);
    const heading = await readEdges(shell.heading);
    const homeLink = await readEdges(shell.homeLinkInPage);
    expect(heading.top).toBeGreaterThan(header.bottom);
    expect(homeLink.bottom).toBeLessThan(footer.top);
    const contentMiddle = (heading.top + homeLink.bottom) / 2;
    const spaceMiddle = (header.bottom + footer.top) / 2;
    expect(Math.abs(contentMiddle - spaceMiddle)).toBeLessThanOrEqual(CENTRE_TOLERANCE_PX);
  });
}
