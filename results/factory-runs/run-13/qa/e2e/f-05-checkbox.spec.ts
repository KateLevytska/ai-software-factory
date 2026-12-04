import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';

enum CheckboxState {
  Unchecked = 0,
  Checked = 1,
  Focus = 2,
  Disabled = 3,
}

test('F-05 AC-1: the unchecked checkbox is empty and the checked one is ticked', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateCheckbox(CheckboxState.Unchecked)).not.toBeChecked();
  await expect(gallery.locateCheckbox(CheckboxState.Checked)).toBeChecked();
});

test('F-05 AC-1: the disabled checkbox cannot be ticked', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateCheckbox(CheckboxState.Disabled)).toBeDisabled();
  await gallery.locateCheckboxLabel(CheckboxState.Disabled).click({ force: true });
  await expect(gallery.locateCheckbox(CheckboxState.Disabled)).not.toBeChecked();
});

test('F-05 AC-1: a click on the label ticks the checkbox and a second click clears it', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateCheckboxLabel(CheckboxState.Unchecked).click();
  await expect(gallery.locateCheckbox(CheckboxState.Unchecked)).toBeChecked();
  await gallery.locateCheckboxLabel(CheckboxState.Unchecked).click();
  await expect(gallery.locateCheckbox(CheckboxState.Unchecked)).not.toBeChecked();
});

test('F-05 AC-1: Space ticks a checkbox the keyboard focused', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateCheckbox(CheckboxState.Focus).focus();
  await expect(gallery.locateCheckbox(CheckboxState.Focus)).toBeFocused();
  await expect(gallery.locateCheckbox(CheckboxState.Focus)).not.toBeChecked();
  await page.keyboard.press('Space');
  await expect(gallery.locateCheckbox(CheckboxState.Focus)).toBeChecked();
});
