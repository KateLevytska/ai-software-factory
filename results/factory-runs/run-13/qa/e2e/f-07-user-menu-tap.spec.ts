import { test } from '@playwright/test';
import { MenusPage } from './menus.page.ts';

test.use({ hasTouch: true });

test('F-07 AC-2: a tap on the icon opens the menu', async ({ page }) => {
  const menus = new MenusPage(page);
  await menus.open();
  await menus.expectClosed();
  await menus.trigger.tap();
  await menus.expectOpen();
});
