import { expect, test, type Route } from '@playwright/test';
import { FramePage } from './frame.page.ts';
import {
  PHOTO_ALT,
  PHOTO_ASPECT_RATIO,
  PHOTO_RATIO_TOLERANCE,
  PHOTO_SAMPLE_FILE,
  PHOTO_SAMPLE_SIZE,
  PLACEHOLDER_PATH,
  PLACEHOLDER_SRC,
  SRCSET_WIDTHS,
  readSrcsetWidths,
} from '../support/frame-texts.ts';
import { HttpStatus } from '../support/http.ts';
import { readLoadedWidth, readSizes } from '../support/layout.ts';

const WITH_PHOTO = 0;
const WITHOUT_PHOTO = 1;
const SIZES = [
  { name: 'the photo sample', index: WITH_PHOTO },
  { name: 'the sample without a photo', index: WITHOUT_PHOTO },
];

test('F-06 AC-2: the photo lists a srcset of the configured widths, small to large', async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  const srcset = await frame.photoImages.nth(WITH_PHOTO).getAttribute('srcset');
  expect(readSrcsetWidths(srcset ?? '')).toEqual(SRCSET_WIDTHS);
});

for (const row of SIZES) {
  test(`F-06 AC-2: ${row.name} sets its width and height`, async ({ page }) => {
    const frame = new FramePage(page);
    await frame.open();
    const image = frame.photoImages.nth(row.index);
    await expect(image).toHaveAttribute('width', String(PHOTO_SAMPLE_SIZE.width));
    await expect(image).toHaveAttribute('height', String(PHOTO_SAMPLE_SIZE.height));
  });

  test(`F-06 AC-2: ${row.name} keeps the 4:3 shape`, async ({ page }) => {
    const frame = new FramePage(page);
    await frame.open();
    await expect(frame.photoFigures.nth(row.index)).toBeVisible();
    const [size] = (await readSizes(frame.photoFigures.nth(row.index))) ?? [];
    expect(Math.abs((size?.width ?? 0) / (size?.height ?? 1) - PHOTO_ASPECT_RATIO)).toBeLessThan(
      PHOTO_RATIO_TOLERANCE
    );
  });

  test(`F-06 AC-2: ${row.name} loads lazily`, async ({ page }) => {
    const frame = new FramePage(page);
    await frame.open();
    await expect(frame.photoImages.nth(row.index)).toHaveAttribute('loading', 'lazy');
  });
}

test('F-06 AC-2: a photo that is there is shown, not the default picture', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await frame.scrollToPhotos(); // a lazy photo is fetched, and could fail, only when it nears the window
  const image = frame.photoImages.nth(WITH_PHOTO);
  await expect.poll(() => readLoadedWidth(image)).toBeGreaterThan(0); // the file itself loaded
  await expect(image).not.toHaveAttribute('src', PLACEHOLDER_SRC);
});

test('F-06 AC-2: without a photo the default picture is shown with the alt text', async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.photoImages.nth(WITHOUT_PHOTO)).toHaveAttribute('src', PLACEHOLDER_SRC);
  await expect(frame.photoImages.nth(WITHOUT_PHOTO)).toHaveAttribute('alt', PHOTO_ALT);
});

test('F-06 AC-2: the default picture is a file the product serves', async ({ page }) => {
  const response = await page.request.get(PLACEHOLDER_PATH);
  expect(response.status()).toBe(HttpStatus.Ok);
  expect(response.headers()['content-type']).toContain('image/svg+xml');
});

const FAILURES = [
  {
    name: 'is refused',
    fail: (route: Route): Promise<void> => route.abort(),
  },
  {
    name: 'is not found',
    fail: (route: Route): Promise<void> =>
      route.fulfill({ status: HttpStatus.NotFound, body: 'not found' }),
  },
];

for (const row of FAILURES) {
  test(`F-06 AC-2: a photo whose file ${row.name} shows the default picture`, async ({ page }) => {
    await page.route(PHOTO_SAMPLE_FILE, row.fail);
    const frame = new FramePage(page);
    await frame.open();
    await frame.scrollToPhotos(); // a lazy photo loads, and so fails, only when it nears the window
    await expect(frame.photoImages.nth(WITH_PHOTO)).toHaveAttribute('src', PLACEHOLDER_SRC);
  });
}

test('F-06 AC-2: the default picture of a failed photo keeps its alt text and size', async ({
  page,
}) => {
  await page.route(PHOTO_SAMPLE_FILE, route => route.abort());
  const frame = new FramePage(page);
  await frame.open();
  await frame.scrollToPhotos();
  const image = frame.photoImages.nth(WITH_PHOTO);
  await expect(image).toHaveAttribute('src', PLACEHOLDER_SRC);
  await expect(image).toHaveAttribute('alt', PHOTO_ALT);
  await expect(image).toHaveAttribute('width', String(PHOTO_SAMPLE_SIZE.width));
  await expect(image).toHaveAttribute('height', String(PHOTO_SAMPLE_SIZE.height));
});
