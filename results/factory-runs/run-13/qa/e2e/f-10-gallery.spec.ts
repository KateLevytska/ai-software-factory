import { expect, test } from '@playwright/test';
import { SearchStatesPage } from './search-states.page.ts';
import { SAMPLE_HEADINGS, SEARCH_STATE_SECTIONS } from '../support/search-states-texts.ts';

for (const section of SEARCH_STATE_SECTIONS) {
  test(`F-10 AC-1: /design-system shows the ${section} section`, async ({ page }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    await expect(
      states.gallery.locateSection(section).getByRole('heading', { level: 2, name: section })
    ).toBeVisible();
  });
}

for (const row of SAMPLE_HEADINGS) {
  test(`F-10 AC-1: ${row.section} is drawn in its «${row.name}» sample`, async ({ page }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    await expect(states.gallery.locateStateHeading(row.section, row.name)).toHaveCount(1);
  });
}
