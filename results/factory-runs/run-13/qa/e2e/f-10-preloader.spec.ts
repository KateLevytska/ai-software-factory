import { expect, test } from '@playwright/test';
import { SearchStatesPage } from './search-states.page.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  countRunningAnimations,
  readPreloaderTimes,
  recordPreloaderTimes,
} from '../support/preloader-timing.ts';
import { readSizes } from '../support/layout.ts';
import { PRELOADER_LABEL } from '../support/search-states-texts.ts';

const DELAY_MS = PRODUCT_CONFIG.ui.loader.delayMs;
/** The recorder sees the page's first render a little after the preloader's own timer started: a small fixed tolerance under the delay. */
const RECORDER_TOLERANCE_MS = 80;
const SEEN_DELAY_MIN_MS = DELAY_MS - RECORDER_TOLERANCE_MS;
const SEEN_DELAY_MAX_MS = DELAY_MS * 5;
const HIDDEN_LABEL_MAX_PX = 1;

test('F-10 AC-2: the preloader has one status role', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.preloaderStatus).toHaveCount(1);
});

test('F-10 AC-2: the preloader status carries the label «Завантаження»', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.preloaderStatus).toHaveText(PRELOADER_LABEL);
});

test('F-10 AC-2: the label of the preloader is hidden from sight', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locatePreloaderLabel()).toHaveCount(1);
  const [size] = await readSizes(states.locatePreloaderLabel());
  expect(size?.width).toBeLessThanOrEqual(HIDDEN_LABEL_MAX_PX);
  expect(size?.height).toBeLessThanOrEqual(HIDDEN_LABEL_MAX_PX);
});

test('F-10 AC-2: the preloader shows its status only after ui.loader.delayMs', async ({ page }) => {
  await recordPreloaderTimes(page);
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.preloaderStatus).toHaveCount(1);
  const times = await readPreloaderTimes(page);
  expect(times.mounted).not.toBeNull();
  expect((times.announced ?? 0) - (times.mounted ?? 0)).toBeGreaterThanOrEqual(SEEN_DELAY_MIN_MS);
  expect((times.announced ?? 0) - (times.mounted ?? 0)).toBeLessThanOrEqual(SEEN_DELAY_MAX_MS);
});

test('F-10 AC-2: the preloader mark moves under normal motion', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.preloaderStatus).toBeVisible();
  await expect.poll(() => countRunningAnimations(states.preloader)).toBeGreaterThan(0);
});

test('F-10 AC-2: the preloader stands still under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.preloaderStatus).toBeVisible();
  await expect.poll(() => countRunningAnimations(states.preloader)).toBe(0);
});
