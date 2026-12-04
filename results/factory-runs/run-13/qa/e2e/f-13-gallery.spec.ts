import { expect, test } from '@playwright/test';
import { PopoversPage } from './popovers.page.ts';
import {
  BELL_POPUP,
  BELL_SAMPLES,
  BELL_UNREAD_COUNT,
  POPOVER_SECTION_VARIANTS,
} from '../support/popover-texts.ts';

for (const row of POPOVER_SECTION_VARIANTS) {
  test(`F-13 AC-2: /design-system shows the ${row.section} section`, async ({ page }) => {
    const popovers = new PopoversPage(page);
    await popovers.open();
    await expect(
      popovers.locateSection(row.section).getByRole('heading', { level: 2, name: row.section })
    ).toBeVisible();
  });

  for (const variant of row.variants) {
    test(`F-13 AC-1: ${row.section} is drawn in its ${variant} variant`, async ({ page }) => {
      const popovers = new PopoversPage(page);
      await popovers.open();
      await expect(popovers.locateVariantHeading(row.section, variant)).toHaveCount(1);
    });
  }
}

for (const sample of BELL_SAMPLES) {
  test(`F-13 AC-1: the bell "${sample.variant}" is named by one sentence`, async ({ page }) => {
    const popovers = new PopoversPage(page);
    await popovers.open();
    await expect(popovers.locateBell(sample.name)).toHaveCount(1);
  });

  test(`F-13 AC-1: the bell "${sample.variant}" opens a dialog and is closed`, async ({ page }) => {
    const popovers = new PopoversPage(page);
    await popovers.open();
    const bell = popovers.locateBell(sample.name);
    await expect(bell).toHaveAttribute('aria-haspopup', BELL_POPUP);
    await expect(bell).toHaveAttribute('aria-expanded', 'false');
  });
}

test('F-13 AC-1: the bell with unread notifications shows its count as a badge', async ({
  page,
}) => {
  const popovers = new PopoversPage(page);
  await popovers.open();
  const bell = popovers.locateBell(BELL_SAMPLES[0].name);
  await expect(bell.getByText(BELL_UNREAD_COUNT, { exact: true })).toBeVisible();
});
