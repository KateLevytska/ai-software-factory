import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import {
  NUMBER_ERROR_TEXT,
  NUMBER_FILLED_VALUE,
  NUMBER_TYPED,
  buildValuePattern,
} from '../support/other-fields-texts.ts';

enum NumberState {
  Empty = 0,
  Filled = 1,
  Focus = 2,
  Error = 3,
  Disabled = 4,
}

test('F-05 AC-2: the empty number field holds no value', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateNumber(NumberState.Empty)).toHaveValue('');
});

test('F-05 AC-2: the filled number field shows its value with its unit', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateNumber(NumberState.Filled)).toHaveValue(
    buildValuePattern(NUMBER_FILLED_VALUE)
  );
});

test('F-05 AC-2: a number field that has the focus still shows its value with its unit', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.locateNumber(NumberState.Filled).focus();
  await expect(gallery.locateNumber(NumberState.Filled)).toBeFocused();
  await expect(gallery.locateNumber(NumberState.Filled)).toHaveValue(
    buildValuePattern(NUMBER_FILLED_VALUE)
  );
});

for (const row of NUMBER_TYPED) {
  test(`F-05 AC-2: ${row.typed} typed into the number field shows the unit while the field keeps the focus`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await gallery.locateNumber(NumberState.Empty).focus();
    await page.keyboard.type(row.typed);
    await expect(gallery.locateNumber(NumberState.Empty)).toBeFocused();
    await expect(gallery.locateNumber(NumberState.Empty)).toHaveValue(buildValuePattern(row.shown));
  });

  test(`F-05 AC-2: ${row.typed} typed into the number field reads «${row.shown}» once it is left`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await gallery.typeNumber(gallery.locateNumber(NumberState.Empty), row.typed);
    await expect(gallery.locateNumber(NumberState.Empty)).toHaveValue(buildValuePattern(row.shown));
  });
}

test('F-05 AC-2: letters typed into the number field leave it empty', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await gallery.typeNumber(gallery.locateNumber(NumberState.Empty), 'abc');
  await expect(gallery.locateNumber(NumberState.Empty)).toHaveValue('');
});

test('F-05 AC-1: the number field in error shows its message and is marked invalid', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateAlerts(GallerySection.NumberField)).toHaveText(NUMBER_ERROR_TEXT);
  await expect(gallery.locateNumber(NumberState.Error)).toHaveAttribute('aria-invalid', 'true');
  await expect(gallery.locateNumber(NumberState.Error)).toHaveAccessibleDescription(
    NUMBER_ERROR_TEXT
  );
});

test('F-05 AC-1: the disabled number field cannot be typed into', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateNumber(NumberState.Disabled)).toBeDisabled();
});
