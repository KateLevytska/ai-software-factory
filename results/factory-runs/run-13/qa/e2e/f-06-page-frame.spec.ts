import { expect, test } from '@playwright/test';
import { FramePage } from './frame.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { readCurrentYear } from '../support/dates.ts';
import { PAGE_CONTENT_SAMPLE, PageState } from '../support/frame-texts.ts';
import { readEdges } from '../support/layout.ts';
import { buildCopyright, SHELL_TEXT } from '../support/shell-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const DEFAULT_SAMPLE = 0;
const BARE_SAMPLE = 1;
const ONE_SAMPLE = 1;
const BOTH_SAMPLES = 2;

test('F-06 AC-1: the footer sample links the logo to the home page', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.footerLogoLink).toHaveAttribute('href', '/');
  await expect(
    frame.footerLogoLink.getByRole('img', { name: SHELL_TEXT.productName })
  ).toBeVisible();
});

test("F-06 AC-1: the footer sample shows the copyright, the year and the product's name", async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.footerText).toHaveText(buildCopyright(readCurrentYear()));
});

test('F-06 AC-1: the default page sample puts its header above the content and its footer under it', async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.pageHeaderSample).toHaveCount(ONE_SAMPLE);
  await expect(frame.pageFooterLinks).toHaveCount(ONE_SAMPLE);
  const header = await readEdges(frame.pageHeaderSample);
  const content = await readEdges(frame.pageMains.nth(DEFAULT_SAMPLE));
  const footer = await readEdges(frame.pageFooterLinks);
  expect(header.bottom).toBeLessThanOrEqual(content.top);
  expect(content.bottom).toBeLessThanOrEqual(footer.top);
});

test('F-06 AC-1: both page samples show their content', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locatePageContents()).toHaveText([PAGE_CONTENT_SAMPLE, PAGE_CONTENT_SAMPLE]);
  await expect(frame.pageMains).toHaveCount(BOTH_SAMPLES);
});

test('F-06 AC-1: the bare page sample has no header', async ({ page }) => {
  // One column at this width: the default sample lies above the bare one, so a header of the
  // bare sample would be a second header text under the «bare» heading.
  await setViewport(page, Viewport.Mobile);
  const frame = new FramePage(page);
  await frame.open();
  const bareHeading = frame.locateStateHeading(GallerySection.Page, PageState.Bare);
  await expect(bareHeading).toBeVisible();
  await expect(frame.pageHeaderSample).toHaveCount(ONE_SAMPLE);
  expect((await readEdges(frame.pageHeaderSample)).bottom).toBeLessThanOrEqual(
    (await readEdges(bareHeading)).top
  );
});

test('F-06 AC-1: the bare page sample has no footer', async ({ page }) => {
  await setViewport(page, Viewport.Mobile);
  const frame = new FramePage(page);
  await frame.open();
  const bareHeading = frame.locateStateHeading(GallerySection.Page, PageState.Bare);
  await expect(bareHeading).toBeVisible();
  await expect(frame.pageFooterLinks).toHaveCount(ONE_SAMPLE);
  expect((await readEdges(frame.pageFooterLinks)).bottom).toBeLessThanOrEqual(
    (await readEdges(bareHeading)).top
  );
  await expect(frame.pageMains.nth(BARE_SAMPLE)).toBeVisible();
});
