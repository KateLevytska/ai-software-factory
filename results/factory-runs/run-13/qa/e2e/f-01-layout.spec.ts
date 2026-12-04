import { expect, test } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { readEdges, readLayoutWidths, readOwnWidth } from '../support/layout.ts';
import { UNKNOWN_ROUTE, UNKNOWN_ROUTES } from '../support/shell-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const WIDTHS = [Viewport.Mobile, Viewport.Desktop];

for (const width of WIDTHS) {
  for (const route of UNKNOWN_ROUTES) {
    test(`F-01 AC-5: ${route} does not scroll sideways at ${width} px`, async ({ page }) => {
      const shell = new ShellPage(page);
      await setViewport(page, width);
      await shell.open(route);
      await expect(shell.footer).toBeVisible();
      const widths = await readLayoutWidths(page);
      expect(widths.innerWidth).toBe(width);
      expect(widths.scrollWidth).toBeLessThanOrEqual(width);
    });
  }

  test(`F-01 AC-5: the fixed header fits its own width at ${width} px`, async ({ page }) => {
    const shell = new ShellPage(page);
    await setViewport(page, width);
    await shell.open(UNKNOWN_ROUTE);
    await expect(shell.headerLogoLink).toBeVisible();
    const own = await readOwnWidth(shell.header);
    const edges = await readEdges(shell.header);
    expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
    expect(edges.left).toBeGreaterThanOrEqual(0);
    expect(edges.right).toBeLessThanOrEqual(width);
  });
}

test('F-01 AC-5: the opened menu lies inside the window at 375 px', async ({ page }) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await shell.openMenu();
  await expect
    .poll(async () => (await readEdges(shell.drawer)).right)
    .toBeLessThanOrEqual(Viewport.Mobile);
  await expect.poll(async () => (await readEdges(shell.drawer)).left).toBeGreaterThanOrEqual(0);
});

test('F-01 AC-5: the opened menu fits its own width at 375 px', async ({ page }) => {
  const shell = new ShellPage(page);
  await setViewport(page, Viewport.Mobile);
  await shell.open(UNKNOWN_ROUTE);
  await shell.openMenu();
  await expect
    .poll(async () => (await readEdges(shell.drawer)).right)
    .toBeLessThanOrEqual(Viewport.Mobile);
  const own = await readOwnWidth(shell.drawer);
  expect(own.scrollWidth).toBeLessThanOrEqual(own.clientWidth);
});
