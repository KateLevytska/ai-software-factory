import { expect, test } from '@playwright/test';
import { SearchStatesPage } from './search-states.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { readSizes } from '../support/layout.ts';
import {
  EMPTY_HINT,
  EMPTY_SAMPLES,
  EMPTY_TITLE,
  ERROR_HINT,
  ERROR_RETRY,
  ERROR_TITLE,
  SKELETON_VARIANTS,
} from '../support/search-states-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

EMPTY_SAMPLES.forEach((row, index) => {
  test(`F-10 AC-1: the «${row.variant}» empty state says «${EMPTY_TITLE}» in a heading`, async ({
    page,
  }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    await expect(states.emptyStates).toHaveCount(EMPTY_SAMPLES.length);
    await expect(
      states.emptyStates.nth(index).getByRole('heading', { level: 2, name: EMPTY_TITLE })
    ).toBeVisible();
  });

  test(`F-10 AC-1: the «${row.variant}» empty state says what to change`, async ({ page }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    await expect(states.emptyStates.nth(index)).toContainText(EMPTY_HINT);
  });

  test(`F-10 AC-1: the «${row.variant}» empty state ${row.action ? `has the action «${row.action}»` : 'has no action'}`, async ({
    page,
  }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    const state = states.emptyStates.nth(index);
    await expect(state.getByRole('heading', { level: 2, name: EMPTY_TITLE })).toBeVisible();
    const buttons = state.getByRole('button');
    await (row.action ? expect(buttons).toHaveText([row.action]) : expect(buttons).toHaveCount(0));
  });
});

test('F-10 AC-1: the error state is an alert with its heading', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.errorState).toHaveCount(1);
  await expect(
    states.errorState.getByRole('heading', { level: 2, name: ERROR_TITLE })
  ).toBeVisible();
});

test('F-10 AC-1: the error state gives a hint what to do', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.errorState).toContainText(ERROR_HINT);
});

test('F-10 AC-1: the error state has the action «Повторити»', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.errorState.getByRole('button')).toHaveText([ERROR_RETRY]);
});

for (const [index, variant] of SKELETON_VARIANTS.entries()) {
  test(`F-10 AC-1: the «${variant}» skeleton card is hidden from assistive technology`, async ({
    page,
  }) => {
    const states = new SearchStatesPage(page);
    await states.open();
    await expect(states.locateSkeleton(index)).toHaveAttribute('aria-hidden', 'true');
  });
}

test('F-10 AC-1: no skeleton card is announced as an article', async ({ page }) => {
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateSkeleton(0)).toBeVisible();
  await expect(
    states.gallery.locateSection(GallerySection.SkeletonCard).getByRole('article')
  ).toHaveCount(0);
});

test('F-10 AC-1: at 375 px the default, room and photo skeleton cards differ in shape', async ({
  page,
}) => {
  await setViewport(page, Viewport.Mobile);
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateSkeleton(SKELETON_VARIANTS.length - 1)).toBeVisible();
  const sizes = await readSizes(states.skeletons);
  const heights = sizes.slice(0, SKELETON_VARIANTS.length).map(size => Math.round(size.height));
  expect(new Set(heights).size).toBe(SKELETON_VARIANTS.length);
});
