import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildStepperText,
  STEPPER_ERROR_TEXT,
  STEPPER_PLURALS,
  STEPPER_START,
  StepperState,
} from '../support/other-fields-texts.ts';

const { guestsMin, guestsMax } = PRODUCT_CONFIG.domain.stay;

for (const row of STEPPER_PLURALS) {
  test(`F-05 AC-2: the stepper shows ${row.count} as «${row.text}»`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    const button =
      row.count >= STEPPER_START
        ? gallery.locateStepperPlus(StepperState.Default)
        : gallery.locateStepperMinus(StepperState.Default);
    await gallery.waitToClickStepper(button, Math.abs(row.count - STEPPER_START));
    await expect(gallery.locateStepperValue(StepperState.Default)).toHaveText(row.text);
  });
}

test('F-05 AC-2: the stepper starts with its value and its noun, never a bare number', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateStepperValue(StepperState.Default)).toHaveText(
    buildStepperText(STEPPER_START)
  );
});

test('F-05 AC-2: the stepper stops at its minimum', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateStepperValue(StepperState.AtMin)).toHaveText(
    buildStepperText(guestsMin)
  );
  await expect(gallery.locateStepperMinus(StepperState.AtMin)).toBeDisabled();
  await expect(gallery.locateStepperPlus(StepperState.AtMin)).toBeEnabled();
});

test('F-05 AC-2: the stepper stops at its maximum', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateStepperValue(StepperState.AtMax)).toHaveText(
    buildStepperText(guestsMax)
  );
  await expect(gallery.locateStepperPlus(StepperState.AtMax)).toBeDisabled();
  await expect(gallery.locateStepperMinus(StepperState.AtMax)).toBeEnabled();
});

test('F-05 AC-2: pressing minus down from the start ends at the minimum and goes no lower', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.waitToClickStepper(
    gallery.locateStepperMinus(StepperState.Default),
    STEPPER_START - guestsMin
  );
  await expect(gallery.locateStepperMinus(StepperState.Default)).toBeDisabled();
  await gallery.locateStepperMinus(StepperState.Default).click({ force: true });
  await expect(gallery.locateStepperValue(StepperState.Default)).toHaveText(
    buildStepperText(guestsMin)
  );
});

test('F-05 AC-2: pressing plus up from the start ends at the maximum and goes no higher', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.waitToClickStepper(
    gallery.locateStepperPlus(StepperState.Default),
    guestsMax - STEPPER_START
  );
  await expect(gallery.locateStepperPlus(StepperState.Default)).toBeDisabled();
  await gallery.locateStepperPlus(StepperState.Default).click({ force: true });
  await expect(gallery.locateStepperValue(StepperState.Default)).toHaveText(
    buildStepperText(guestsMax)
  );
});

test('F-05 AC-2: the stepper leaves its limit when pressed back', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateStepperMinus(StepperState.AtMax).click();
  await expect(gallery.locateStepperValue(StepperState.AtMax)).toHaveText(
    buildStepperText(guestsMax - 1)
  );
  await expect(gallery.locateStepperPlus(StepperState.AtMax)).toBeEnabled();
});

test('F-05 AC-1: the stepper in error shows its limits in words', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateAlerts(GallerySection.Stepper)).toHaveText(STEPPER_ERROR_TEXT);
});

test('F-05 AC-1: the disabled stepper has both buttons disabled and keeps its value', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateStepperMinus(StepperState.Disabled)).toBeDisabled();
  await expect(gallery.locateStepperPlus(StepperState.Disabled)).toBeDisabled();
  await expect(gallery.locateStepperValue(StepperState.Disabled)).toHaveText(
    buildStepperText(STEPPER_START)
  );
});
