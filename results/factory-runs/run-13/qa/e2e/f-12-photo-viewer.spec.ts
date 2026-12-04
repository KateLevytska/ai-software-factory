import { expect, test } from '@playwright/test';
import { PhotosPage } from './photos.page.ts';
import { readEdges } from '../support/layout.ts';
import { NEXT_EDGE_GAP_MAX_PX } from '../support/photo-texts.ts';
import {
  GalleryVariant,
  SAMPLE_PHOTO_COUNT,
  VIEWER_CLOSE,
  VIEWER_NEXT,
  VIEWER_PREVIOUS,
  VIEWER_SAMPLE_POSITION,
  VIEWER_THUMBNAILS_SWITCH,
  ViewerState,
  buildCounterText,
  buildThumbnailName,
} from '../support/photos-texts.ts';

const OPENED_POSITION = 3;

test('F-12 AC-1: the viewer with thumbnails lists every photo and marks the shown one', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewerSample(ViewerState.ThumbnailsShown);
  await expect(viewer.getByRole('button', { name: VIEWER_THUMBNAILS_SWITCH })).toHaveAttribute(
    'aria-expanded',
    'true'
  );
  await expect(viewer.getByRole('listitem')).toHaveCount(SAMPLE_PHOTO_COUNT);
  await expect(
    viewer.getByRole('button', { name: buildThumbnailName(VIEWER_SAMPLE_POSITION) })
  ).toHaveAttribute('aria-current', 'true');
  await expect(photos.locateShownCounter(viewer)).toHaveText(
    buildCounterText(VIEWER_SAMPLE_POSITION, SAMPLE_PHOTO_COUNT)
  );
});

test('F-12 AC-1: the viewer without thumbnails shows none and its switch is collapsed', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewerSample(ViewerState.ThumbnailsHidden);
  await expect(viewer.getByRole('button', { name: VIEWER_THUMBNAILS_SWITCH })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  await expect(viewer.getByRole('listitem')).toHaveCount(0);
  await expect(photos.locateShownCounter(viewer)).toHaveText(
    buildCounterText(VIEWER_SAMPLE_POSITION, SAMPLE_PHOTO_COUNT)
  );
});

test('F-12 AC-1: while thumbnails are shown the next button sits left of the strip', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewerSample(ViewerState.ThumbnailsShown);
  const next = await readEdges(viewer.getByRole('button', { name: VIEWER_NEXT }));
  const strip = await readEdges(viewer.getByRole('list'));
  expect(next.right).toBeLessThanOrEqual(strip.left);
});

test('F-12 AC-1: once thumbnails are hidden the next button sits at the screen edge', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewerSample(ViewerState.ThumbnailsHidden);
  const next = await readEdges(viewer.getByRole('button', { name: VIEWER_NEXT }));
  const screen = await readEdges(viewer);
  expect(screen.right - next.right).toBeLessThanOrEqual(NEXT_EDGE_GAP_MAX_PX);
});

test('F-12 AC-2: the next button of an opened viewer shows the following photo', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.Default, OPENED_POSITION).click();
  await photos.waitForOpenedViewer();
  const viewer = photos.locateOpenedViewer();
  await viewer.getByRole('button', { name: VIEWER_NEXT }).click();
  await expect(photos.locateShownCounter(viewer)).toHaveText(
    buildCounterText(OPENED_POSITION + 1, SAMPLE_PHOTO_COUNT)
  );
});

test('F-12 AC-2: the previous button of an opened viewer shows the photo before', async ({
  page,
}) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.Default, OPENED_POSITION).click();
  await photos.waitForOpenedViewer();
  const viewer = photos.locateOpenedViewer();
  await viewer.getByRole('button', { name: VIEWER_PREVIOUS }).click();
  await expect(photos.locateShownCounter(viewer)).toHaveText(
    buildCounterText(OPENED_POSITION - 1, SAMPLE_PHOTO_COUNT)
  );
});

test('F-12 AC-2: the close button removes the opened viewer', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.Default, 1).click();
  await photos.waitForOpenedViewer();
  await photos.locateOpenedViewer().getByRole('button', { name: VIEWER_CLOSE }).click();
  await expect(photos.viewers).toHaveCount(2);
});

test('F-12 AC-2: Escape removes the opened viewer', async ({ page }) => {
  const photos = new PhotosPage(page);
  await photos.open();
  await photos.locatePhoto(GalleryVariant.Default, 1).click();
  await photos.waitForOpenedViewer();
  await page.keyboard.press('Escape');
  await expect(photos.viewers).toHaveCount(2);
});
