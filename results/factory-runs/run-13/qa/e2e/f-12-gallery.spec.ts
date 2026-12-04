import { expect, test } from '@playwright/test';
import { PhotosPage } from './photos.page.ts';
import { PHOTO_SECTION_STATES } from '../support/photos-texts.ts';

for (const row of PHOTO_SECTION_STATES) {
  test(`F-12 AC-1: /design-system shows the ${row.section} section`, async ({ page }) => {
    const photos = new PhotosPage(page);
    await photos.open();
    await expect(
      photos.gallery
        .locateSection(row.section)
        .getByRole('heading', { level: 2, name: row.section })
    ).toBeVisible();
  });

  for (const state of row.states) {
    test(`F-12 AC-1: ${row.section} is drawn in its ${state} state`, async ({ page }) => {
      const photos = new PhotosPage(page);
      await photos.open();
      await expect(photos.gallery.locateStateHeading(row.section, state)).toHaveCount(1);
    });
  }
}
