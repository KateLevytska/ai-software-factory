import { expect, test } from '@playwright/test';
import { DialogsPage } from './dialogs.page.ts';
import { DIALOG_SECTION_VARIANTS } from '../support/dialog-texts.ts';

for (const row of DIALOG_SECTION_VARIANTS) {
  test(`F-11 AC-1: /design-system shows the ${row.section} section`, async ({ page }) => {
    const dialogs = new DialogsPage(page);
    await dialogs.open();
    await expect(
      dialogs.locateSection(row.section).getByRole('heading', { level: 2, name: row.section })
    ).toBeVisible();
  });

  for (const variant of row.variants) {
    test(`F-11 AC-1: ${row.section} is drawn in its ${variant} variant`, async ({ page }) => {
      const dialogs = new DialogsPage(page);
      await dialogs.open();
      await expect(dialogs.locateVariantHeading(row.section, variant)).toHaveCount(1);
    });
  }
}
