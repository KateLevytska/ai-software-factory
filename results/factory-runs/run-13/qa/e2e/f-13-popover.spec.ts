import { expect, test } from '@playwright/test';
import { PopoversPage } from './popovers.page.ts';
import { POPOVER_TEXT } from '../support/popover-texts.ts';

test('F-13 AC-1: the popover sample is drawn open under its trigger with its content', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await expect(popovers.popover).toBeVisible();
  await expect(popovers.popover.getByText(POPOVER_TEXT.content)).toBeVisible();
});

test('F-13 AC-3: a click outside leaves a popover whose field has an error open', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await expect(popovers.popover).toBeVisible();
  await popovers.closeByClickingOutside();
  await popovers.waitForPopoverToSettle(); // a popover the library closed would be gone by now
  await expect(popovers.popover).toBeVisible();
});

test('F-13 AC-3: Escape closes the popover, even while its field has an error', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await expect(popovers.popover).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popovers.popover).toHaveCount(0);
});

test('F-13 AC-3: the popover opens with the keyboard and the focus enters it', async ({ page }) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await page.keyboard.press('Escape');
  await expect(popovers.popover).toHaveCount(0);
  await popovers.openPopoverWithKeyboard();
  await expect(popovers.popover).toBeFocused(); // no control inside: the panel itself takes the focus
});

test('F-13 AC-3: Escape closes a popover opened by the keyboard and the focus returns to its trigger', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  await page.keyboard.press('Escape');
  await expect(popovers.popover).toHaveCount(0);
  await popovers.openPopoverWithKeyboard();
  await page.keyboard.press('Escape');
  await expect(popovers.popover).toHaveCount(0);
  await expect(popovers.popoverTrigger).toBeFocused();
});
