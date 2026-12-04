import { test } from '@playwright/test';
import { MenusPage } from './menus.page.ts';

test('F-07 AC-2: the user menu is closed before anything is done', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.expectClosed();
});

test('F-07 AC-2: hovering the icon with a mouse opens the menu', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.expectClosed();
  await menus.trigger.hover();
  await menus.expectOpen();
});

test('F-07 AC-2: a click on the icon opens the menu (the keyboard activates it with a click)', async ({
  page,
}) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.expectClosed();
  await menus.openWithKeyboard();
  await menus.expectOpen();
});

test('F-07 AC-2: a click after the hover keeps the menu open', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.trigger.hover();
  await menus.expectOpen();
  await menus.trigger.click();
  await menus.expectOpen();
  // The close of a menu shows only when its animation ends, so the state right after the click proves little:
  // a menu that stayed open is closed by a second click, one that the first click had closed would be reopened by it.
  await menus.trigger.click();
  await menus.expectClosed();
});

test('F-07 AC-2: the menu opened by hover closes when the pointer leaves', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.trigger.hover();
  await menus.expectOpen();
  await menus.closeByLeavingWithPointer();
  await menus.expectClosed();
});

test('F-07 AC-2: a click outside closes the menu', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.openWithKeyboard();
  await menus.expectOpen();
  await menus.closeByClickingOutside();
  await menus.expectClosed();
});

test('F-07 AC-2: Escape closes the menu', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.openWithKeyboard();
  await menus.expectOpen();
  await page.keyboard.press('Escape');
  await menus.expectClosed();
});
