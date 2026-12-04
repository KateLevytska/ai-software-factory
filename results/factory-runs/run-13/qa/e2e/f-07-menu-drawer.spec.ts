import { expect, test } from '@playwright/test';
import { ShellPage } from './shell.page.ts';
import { readEdges } from '../support/layout.ts';
import {
  DRAWER_WIDTH_PERCENT,
  DRAWER_WIDTHS,
  FULL_SCREEN_WIDTHS,
  NAV_MIN_WIDTH,
  SCROLL_WIDTHS,
} from '../support/menu-texts.ts';
import { UNKNOWN_ROUTE } from '../support/shell-texts.ts';
import { GalleryRoute } from '../support/routes.ts';
import { setViewport } from '../support/viewports.ts';

const HEIGHT_PX = 800;
const ALL_MENU_WIDTHS = [...FULL_SCREEN_WIDTHS, ...DRAWER_WIDTHS];
const TAB_PRESSES = 6;

async function openMenuAt(shell: ShellPage, width: number, route = UNKNOWN_ROUTE): Promise<void> {
  await setViewport(shell.page, width, HEIGHT_PX);
  await shell.open(route);
  await shell.openMenu();
}

for (const width of FULL_SCREEN_WIDTHS) {
  test(`F-07 AC-3: at ${width} px the menu fills the whole window`, async ({ page }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await expect
      .poll(async () => readEdges(shell.drawer))
      .toEqual({ top: 0, bottom: HEIGHT_PX, left: 0, right: width });
  });
}

for (const width of DRAWER_WIDTHS) {
  test(`F-07 AC-3: at ${width} px the menu is a drawer of the configured share of the width on the right`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    const expectedWidth = (width * DRAWER_WIDTH_PERCENT) / 100;
    await expect
      .poll(async () => {
        const edges = await readEdges(shell.drawer);
        return {
          width: Math.round(edges.right - edges.left),
          rightGap: Math.round(width - edges.right),
          top: edges.top,
          bottom: edges.bottom,
        };
      })
      .toEqual({ width: Math.round(expectedWidth), rightGap: 0, top: 0, bottom: HEIGHT_PX });
  });

  test(`F-07 AC-3: at ${width} px the page shows through beside the drawer`, async ({ page }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await expect.poll(async () => (await readEdges(shell.drawer)).left).toBeGreaterThan(0);
  });
}

test('F-07 AC-3: from the width where the items show, there is no menu button', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, NAV_MIN_WIDTH);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.mainMenu).toBeVisible();
  await expect(shell.openMenuButton).toBeHidden();
});

test('F-07 AC-3: one pixel below that width the items hide behind the menu button', async ({
  page,
}) => {
  const shell = new ShellPage(page);
  await setViewport(page, NAV_MIN_WIDTH - 1);
  await shell.open(UNKNOWN_ROUTE);
  await expect(shell.openMenuButton).toBeVisible();
  await expect(shell.mainMenu).toBeHidden();
});

for (const width of ALL_MENU_WIDTHS) {
  test(`F-07 AC-3: at ${width} px the focus is inside the menu as soon as it opens`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await expect.poll(() => shell.readFocusInside()).toBe(true);
  });

  test(`F-07 AC-3: at ${width} px the focus stays inside the opened menu`, async ({ page }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    for (let press = 0; press < TAB_PRESSES; press++) {
      await page.keyboard.press('Tab');
      await expect.poll(() => shell.readFocusInside()).toBe(true);
    }
  });

  test(`F-07 AC-3: at ${width} px Shift+Tab does not leave the opened menu either`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    for (let press = 0; press < TAB_PRESSES; press++) {
      await page.keyboard.press('Shift+Tab');
      await expect.poll(() => shell.readFocusInside()).toBe(true);
    }
  });

  test(`F-07 AC-3: at ${width} px the close button closes the menu`, async ({ page }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await shell.closeMenu();
    await expect(shell.openMenuButton).toBeVisible();
  });

  test(`F-07 AC-3: at ${width} px Escape closes the menu`, async ({ page }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await page.keyboard.press('Escape');
    await expect(shell.drawer).toBeHidden();
  });
}

for (const width of DRAWER_WIDTHS) {
  test(`F-07 AC-3: at ${width} px a click on the overlay beside the drawer closes it`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await openMenuAt(shell, width);
    await expect.poll(async () => (await readEdges(shell.drawer)).left).toBeGreaterThan(0);
    await shell.closeByClickingMask();
    await expect(shell.drawer).toBeHidden();
  });
}

for (const width of SCROLL_WIDTHS) {
  test(`F-07 AC-3: at ${width} px the page scrolls with the wheel when the menu is closed`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await setViewport(page, width, HEIGHT_PX);
    await shell.open(GalleryRoute.DesignSystem);
    await shell.scrollByWheel();
    await expect.poll(() => shell.readScrollY()).toBeGreaterThan(0);
  });

  test(`F-07 AC-3: at ${width} px the page does not scroll under the opened menu`, async ({
    page,
  }) => {
    const shell = new ShellPage(page);
    await setViewport(page, width, HEIGHT_PX);
    await shell.open(GalleryRoute.DesignSystem);
    await expect.poll(() => shell.readScrollY()).toBe(0);
    await shell.openMenu();
    await expect.poll(() => shell.readScrollY()).toBe(0);
    await shell.scrollByWheel();
    await expect.poll(() => shell.readScrollY()).toBe(0);
  });
}
