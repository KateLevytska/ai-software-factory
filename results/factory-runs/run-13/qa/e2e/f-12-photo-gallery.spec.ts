import { expect, test } from '@playwright/test';
import { PhotosPage } from './photos.page.ts';
import { PLACEHOLDER_SRC } from '../support/frame-texts.ts';
import { isBeside, isUnder, readEdges } from '../support/layout.ts';
import { setViewport, Viewport } from '../support/viewports.ts';
import {
  GalleryVariant,
  SAMPLE_PHOTO_COUNT,
  buildCounterText,
  buildOpenPhotoName,
  buildThumbnailName,
} from '../support/photos-texts.ts';

const SAMPLE_BUTTONS = 8;
const TWO_PHOTOS = 2;
/** The chips the samples draw: one for the default variant and one for `two`; `one` and `none` have none. */
const SAMPLE_CHIPS = 2;
const HEIGHT_TOLERANCE_PX = 4;
const LARGE_PLACE_ROWS = 2;
const DEFAULT_OPEN_POSITIONS = [1, 2, 3];

test.beforeEach(async ({ page }) => {
  await setViewport(page, Viewport.Desktop);
});

test('F-12 AC-2: three or more photos give three places and the chip with the count', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locatePhoto(GalleryVariant.Default, 3)).toBeVisible();
  await expect(photos.locateAllPhotosChip(GalleryVariant.Default)).toBeVisible();
  await expect(
    photos.photoGallery.getByRole('button', { name: buildOpenPhotoName(3) })
  ).toHaveCount(1);
  await expect(
    photos.photoGallery.getByRole('button', { name: buildOpenPhotoName(4) })
  ).toHaveCount(0);
});

test('F-12 AC-2: no photo takes one place over the full width of the gallery', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const large = await readEdges(photos.locatePhoto(GalleryVariant.Default, 1));
  const small = await readEdges(photos.locatePhoto(GalleryVariant.Default, 2));
  const empty = await readEdges(photos.locateEmptyPlace());
  expect(empty.right - empty.left).toBeGreaterThanOrEqual(
    small.right - large.left - HEIGHT_TOLERANCE_PX
  );
});

test('F-12 AC-2: with three or more photos one is large and two are small beside it', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const large = await readEdges(photos.locatePhoto(GalleryVariant.Default, 1));
  const upper = await readEdges(photos.locatePhoto(GalleryVariant.Default, 2));
  const lower = await readEdges(photos.locatePhoto(GalleryVariant.Default, 3));
  expect(isBeside(large, upper)).toBe(true);
  expect(isBeside(large, lower)).toBe(true);
  expect(isUnder(upper, lower)).toBe(true);
  expect(large.right - large.left).toBeGreaterThan(upper.right - upper.left);
  expect(large.bottom - large.top).toBeGreaterThan(
    (upper.bottom - upper.top) * LARGE_PLACE_ROWS - HEIGHT_TOLERANCE_PX
  );
});

test('F-12 AC-2: two photos give two places, the second beside the first, and no third', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const first = await readEdges(photos.locatePhoto(GalleryVariant.Two, 1));
  const second = await readEdges(photos.locatePhoto(GalleryVariant.Two, 2));
  expect(isBeside(first, second)).toBe(true);
  await expect(photos.locateAllPhotosChip(GalleryVariant.Two)).toBeVisible();
  await expect(
    photos.photoGallery.getByRole('button', { name: buildOpenPhotoName(3) })
  ).toHaveCount(1);
});

test('F-12 AC-2: with two photos the second stands on the upper small place', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const first = await readEdges(photos.locatePhoto(GalleryVariant.Two, 1));
  const second = await readEdges(photos.locatePhoto(GalleryVariant.Two, 2));
  expect(Math.abs(second.top - first.top)).toBeLessThanOrEqual(HEIGHT_TOLERANCE_PX);
  const largeHeight = first.bottom - first.top;
  expect(Math.abs(second.bottom - second.top - largeHeight / LARGE_PLACE_ROWS)).toBeLessThanOrEqual(
    HEIGHT_TOLERANCE_PX + LARGE_PLACE_ROWS
  );
});

test('F-12 AC-2: one photo takes one place over the full width of the gallery', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const large = await readEdges(photos.locatePhoto(GalleryVariant.Default, 1));
  const small = await readEdges(photos.locatePhoto(GalleryVariant.Default, 2));
  const only = await readEdges(photos.locatePhoto(GalleryVariant.One, 1));
  expect(only.right - only.left).toBeGreaterThanOrEqual(
    small.right - large.left - HEIGHT_TOLERANCE_PX
  );
  await expect(
    photos.photoGallery.getByRole('button', { name: buildOpenPhotoName(2) })
  ).toHaveCount(TWO_PHOTOS);
});

test('F-12 AC-2: one photo has no chip with the count', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateAllChips()).toHaveCount(SAMPLE_CHIPS);
});

test('F-12 AC-2: no photo shows the default picture alone, and it is not a button', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await expect(photos.locateEmptyPlace().getByRole('presentation')).toHaveAttribute(
    'src',
    PLACEHOLDER_SRC
  );
  await expect(photos.galleryButtons).toHaveCount(SAMPLE_BUTTONS);
});

for (const position of DEFAULT_OPEN_POSITIONS) {
  test(`F-12 AC-2: pressing photo ${position} opens the viewer at it`, async ({ page }) => {
    const photos = new PhotosPage(page);
    await photos.open();
    await photos.locatePhoto(GalleryVariant.Default, position).click();
    await photos.waitForOpenedViewer();
    const viewer = photos.locateOpenedViewer();
    await expect(photos.locateShownCounter(viewer)).toHaveText(
      buildCounterText(position, SAMPLE_PHOTO_COUNT)
    );
    await expect(
      viewer.getByRole('button', { name: buildThumbnailName(position) })
    ).toHaveAttribute('aria-current', 'true');
  });
}

test('F-12 AC-2: pressing the second of two photos opens the viewer at it', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.Two, 2).click();
  await photos.waitForOpenedViewer();
  await expect(photos.locateShownCounter(photos.locateOpenedViewer())).toHaveText(
    buildCounterText(2, TWO_PHOTOS)
  );
});

test('F-12 AC-2: pressing the only photo opens the viewer at it', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.One, 1).click();
  await photos.waitForOpenedViewer();
  await expect(photos.locateShownCounter(photos.locateOpenedViewer())).toHaveText(
    buildCounterText(1, 1)
  );
});

test('F-12 AC-2: the chip with the count opens the viewer over all the photos', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locateAllPhotosChip(GalleryVariant.Default).click();
  await photos.waitForOpenedViewer();
  await expect(photos.locateShownCounter(photos.locateOpenedViewer())).toContainText(
    `/ ${SAMPLE_PHOTO_COUNT}`
  );
});
