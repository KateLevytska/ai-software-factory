import { expect, test } from '@playwright/test';
import { FramePage } from './frame.page.ts';
import { BACKDROP_BLUR, BACKDROP_DEFAULT_PHOTO, NO_FILTER } from '../support/frame-texts.ts';
import { readFilterChain } from '../support/layout.ts';

const DEFAULT_PHOTO_SAMPLE = 0;
const OWN_PHOTO_SAMPLE = 1;
const SAMPLES = [
  { name: 'the sample with the default photo', index: DEFAULT_PHOTO_SAMPLE },
  { name: 'the sample with its own photo', index: OWN_PHOTO_SAMPLE },
];

for (const row of SAMPLES) {
  test(`F-06 AC-3: the photo of ${row.name} is blurred by the brand's blur`, async ({ page }) => {
    const frame = new FramePage(page);
    await frame.open();
    await expect(frame.backdropPhotos.nth(row.index)).toHaveCSS('filter', BACKDROP_BLUR);
  });

  test(`F-06 AC-3: the content of ${row.name} is not blurred`, async ({ page }) => {
    const frame = new FramePage(page);
    await frame.open();
    const content = frame.backdropContents.nth(row.index);
    await expect(content).toBeVisible();
    const filters = await readFilterChain(content);
    expect(filters.filter(filter => filter !== NO_FILTER)).toEqual([]);
  });
}

test('F-06 AC-1: a backdrop without a photo shows the default one', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.backdropPhotos.nth(DEFAULT_PHOTO_SAMPLE)).toHaveAttribute(
    'src',
    BACKDROP_DEFAULT_PHOTO
  );
});

test('F-06 AC-1: a backdrop with its own photo shows it, not the default one', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.backdropPhotos.nth(OWN_PHOTO_SAMPLE)).toHaveAttribute('src', /.+/);
  await expect(frame.backdropPhotos.nth(OWN_PHOTO_SAMPLE)).not.toHaveAttribute(
    'src',
    BACKDROP_DEFAULT_PHOTO
  );
});
