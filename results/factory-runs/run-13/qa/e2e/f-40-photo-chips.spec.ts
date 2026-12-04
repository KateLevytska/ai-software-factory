import { expect, test } from '@playwright/test';
import { PhotosPage } from './photos.page.ts';
import {
  GALLERY_CHIPS,
  NEXT_EDGE_GAP_MAX_PX,
  THUMBNAILS_SWITCH,
  VIEWER_COUNTER_AFTER_NEXT,
  ViewerIndex,
} from '../support/photo-texts.ts';
import { isBeside, isTopmost, readEdges } from '../support/layout.ts';
import { MIN_TEXT_CONTRAST } from '../support/theme.ts';
import { ALL_VIEWPORTS, setViewport, Viewport } from '../support/viewports.ts';

const VIEWER_SWITCHES = [
  { state: 'shown', index: ViewerIndex.ThumbnailsShown },
  { state: 'hidden', index: ViewerIndex.ThumbnailsHidden },
] as const;

for (const width of ALL_VIEWPORTS) {
  for (const row of GALLERY_CHIPS) {
    test(`F-40 AC-1: the «${row.name}» chip of the ${row.variant} gallery is readable on the scrim at ${width} px`, async ({
      page,
    }) => {
      await setViewport(page, width);
      const photos = new PhotosPage(page);
      await photos.open();
      const chip = photos.locateGalleryChip(row.name);
      await expect(chip).toBeVisible();
      await expect
        .poll(() => photos.readChipContrast(chip))
        .toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });
  }

  for (const row of VIEWER_SWITCHES) {
    test(`F-40 AC-1: the «${THUMBNAILS_SWITCH}» chip of the viewer with thumbnails ${row.state} is readable on the scrim at ${width} px`, async ({
      page,
    }) => {
      await setViewport(page, width);
      const photos = new PhotosPage(page);
      await photos.open();
      const chip = photos.locateSwitch(photos.locateViewer(row.index));
      await expect(chip).toBeVisible();
      await expect
        .poll(() => photos.readChipContrast(chip))
        .toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    });
  }

  test(`F-40 AC-2: nothing lies over the «${THUMBNAILS_SWITCH}» switch while thumbnails are shown at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    const photos = new PhotosPage(page);
    await photos.open();
    const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
    await expect(photos.locateStrip(viewer)).toBeVisible();
    const switchButton = photos.locateSwitch(viewer);
    await expect(switchButton).toBeVisible();
    await expect.poll(() => isTopmost(switchButton)).toBe(true);
  });

  test(`F-40 AC-2: pressing the «${THUMBNAILS_SWITCH}» switch hides the thumbnails at ${width} px`, async ({
    page,
  }) => {
    await setViewport(page, width);
    const photos = new PhotosPage(page);
    await photos.open();
    const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
    await expect(photos.locateStrip(viewer)).toBeVisible();
    await photos.locateSwitch(viewer).click();
    await expect(photos.locateSwitch(viewer)).toHaveAttribute('aria-expanded', 'false');
    await expect(photos.locateStrip(viewer)).toHaveCount(0);
  });
}

test('F-40 AC-2: nothing lies over the next-photo button while thumbnails are shown', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
  const next = photos.locateNext(viewer);
  await expect(next).toBeVisible();
  await expect.poll(() => isTopmost(next)).toBe(true);
});

test('F-40 AC-2: the next-photo button lies left of the thumbnails strip while thumbnails are shown', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
  await expect(photos.locateStrip(viewer)).toBeVisible();
  const next = await readEdges(photos.locateNext(viewer));
  const strip = await readEdges(photos.locateStrip(viewer));
  expect(isBeside(next, strip)).toBe(true);
});

test('F-40 AC-2: pressing the next-photo button with thumbnails shown shows the next photo', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
  await expect(photos.locateCounter(viewer)).toBeVisible();
  await photos.locateNext(viewer).click();
  await expect(photos.locateCounter(viewer, VIEWER_COUNTER_AFTER_NEXT)).toBeVisible();
  await expect(photos.locateCounter(viewer)).toHaveCount(0);
});

test('F-40 AC-2: the next-photo button sits at the screen edge once thumbnails are hidden', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewer(ViewerIndex.ThumbnailsHidden);
  await expect(photos.locateNext(viewer)).toBeVisible();
  const [next, screen] = [await readEdges(photos.locateNext(viewer)), await readEdges(viewer)];
  expect(screen.right - next.right).toBeLessThanOrEqual(NEXT_EDGE_GAP_MAX_PX);
});

test('F-40 AC-2: the next-photo button is hidden below sm while thumbnails are shown, not under the strip', async ({
  page,
}) => {
  await setViewport(page, Viewport.Mobile);
  const photos = new PhotosPage(page);
  await photos.open();
  const viewer = photos.locateViewer(ViewerIndex.ThumbnailsShown);
  await expect(photos.locatePrevious(viewer)).toBeVisible();
  await expect(photos.locateStrip(viewer)).toBeVisible();
  await expect(photos.locateNext(viewer)).toBeHidden();
});
