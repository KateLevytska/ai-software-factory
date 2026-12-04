import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { SECTION_STATES } from '../support/other-fields-texts.ts';

for (const row of SECTION_STATES) {
  test(`F-05 AC-1: /design-system shows the ${row.section} section`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(
      gallery.locateSection(row.section).getByRole('heading', { level: 2, name: row.section })
    ).toBeVisible();
  });

  for (const state of row.states) {
    test(`F-05 AC-1: ${row.section} shows its ${state} state`, async ({ page }) => {
      const gallery = new DesignSystemPage(page);
      await gallery.open();
      await expect(gallery.locateStateHeading(row.section, state)).toBeVisible();
    });
  }

  test(`F-05 AC-1: ${row.section} lists exactly its states`, async ({ page }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateSection(row.section).getByRole('heading', { level: 3 })).toHaveText([
      ...row.states,
    ]);
  });
}
