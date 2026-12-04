import { expect, test } from '@playwright/test';
import { PopoversPage } from './popovers.page.ts';
import { MENU_TEXT } from '../support/popover-texts.ts';

test('F-13 AC-1: the menu in its place offers its actions, the destroying one last', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  const items = popovers.inlineMenu.getByRole('menuitem');
  await expect(items).toHaveCount(MENU_TEXT.actions.length);
  await expect(items.nth(0)).toHaveText(MENU_TEXT.actions[0]);
  await expect(items.nth(1)).toHaveText(MENU_TEXT.actions[1]);
});

test('F-13 AC-3: the popup menu is closed before the trigger is used', async ({ page }) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await expect(popovers.menus).toHaveCount(1); // only the menu in its place
  await expect(popovers.menuTrigger).toHaveAttribute('aria-expanded', 'false');
});

test('F-13 AC-3: the popup menu opens with the keyboard', async ({ page }) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await popovers.openMenuWithKeyboard();
  await expect(popovers.menuTrigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('menuitem', { name: MENU_TEXT.actions[0] })).toHaveCount(2);
});

test('F-13 AC-3: the arrow keys move through the actions of the popup menu', async ({ page }) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await popovers.openMenuWithKeyboard();
  const popup = popovers.menus.last();
  const first = page.getByRole('menuitem', { name: MENU_TEXT.actions[0] }).last();
  const second = page.getByRole('menuitem', { name: MENU_TEXT.actions[1] }).last();
  await page.keyboard.press('ArrowDown');
  await expect(popup).toHaveAttribute(
    'aria-activedescendant',
    (await first.getAttribute('id')) ?? ''
  );
  await page.keyboard.press('ArrowDown');
  await expect(popup).toHaveAttribute(
    'aria-activedescendant',
    (await second.getAttribute('id')) ?? ''
  );
});

test('F-13 AC-3: Enter on an action of the popup menu chooses it and closes the menu', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await popovers.openMenuWithKeyboard();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(popovers.menus).toHaveCount(1);
  await expect(popovers.menuTrigger).toHaveAttribute('aria-expanded', 'false');
});

test('F-13 AC-3: Escape closes the popup menu and the focus returns to its trigger', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await popovers.openMenuWithKeyboard();
  await page.keyboard.press('Escape');
  await expect(popovers.menus).toHaveCount(1);
  await expect(popovers.menuTrigger).toHaveAttribute('aria-expanded', 'false');
  await expect(popovers.menuTrigger).toBeFocused();
});

test('F-13 AC-3: a click outside closes the popup menu', async ({ page }) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await popovers.openMenuWithKeyboard();
  await popovers.closeByClickingOutside();
  await expect(popovers.menus).toHaveCount(1);
});
