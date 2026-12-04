import { expect, test } from '@playwright/test';
import { SearchStatesPage } from './search-states.page.ts';
import { isBeside, isUnder, readEdges } from '../support/layout.ts';
import { FILTER_AMENITIES, FILTER_SAMPLES } from '../support/search-states-texts.ts';
import { setViewport, Viewport } from '../support/viewports.ts';

const CLOSED_SAMPLE = 0;
const OPEN_SAMPLE = 1;

test('F-10 AC-1: from the desktop width both filter bars show their filters without «Фільтри»', async ({
  page,
}) => {
  await setViewport(page, Viewport.Desktop);
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateAmenities()).toHaveCount(FILTER_SAMPLES.length);
  await expect(states.locateAmenities().first()).toHaveAccessibleName(FILTER_AMENITIES);
  await expect(states.locateFilterTrigger(CLOSED_SAMPLE)).toHaveCount(0);
});

for (const row of FILTER_SAMPLES) {
  test(`F-10 AC-1: at 1280 px «Скинути» stands beside the filters of the «${row.variant}» filter bar`, async ({
    page,
  }) => {
    await setViewport(page, Viewport.Desktop);
    const states = new SearchStatesPage(page);
    await states.open();
    const sample = row.variant === 'open' ? OPEN_SAMPLE : CLOSED_SAMPLE;
    const filters = states.locateVisibleAmenityFace().nth(sample);
    const reset = states.locateResetButton(sample);
    await expect(reset).toBeVisible();
    expect(isBeside(await readEdges(filters), await readEdges(reset))).toBe(true);
  });
}

for (const row of FILTER_SAMPLES) {
  test(`F-10 AC-1: at 375 px the «${row.variant}» filter bar has «Фільтри» with aria-expanded ${row.expanded}`, async ({
    page,
  }) => {
    await setViewport(page, Viewport.Mobile);
    const states = new SearchStatesPage(page);
    await states.open();
    const sample = row.variant === 'open' ? OPEN_SAMPLE : CLOSED_SAMPLE;
    await expect(states.locateFilterTrigger(sample)).toBeVisible();
    await expect(states.locateFilterTrigger(sample)).toHaveAttribute('aria-expanded', row.expanded);
  });
}

test('F-10 AC-1: at 375 px only the open filter bar shows its filters', async ({ page }) => {
  await setViewport(page, Viewport.Mobile);
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateFilterTrigger(CLOSED_SAMPLE)).toHaveAttribute('aria-expanded', 'false');
  await expect(states.locateAmenities()).toHaveCount(1);
});

test('F-10 AC-1: at 375 px the open filter bar draws its filters under «Фільтри»', async ({
  page,
}) => {
  await setViewport(page, Viewport.Mobile);
  const states = new SearchStatesPage(page);
  await states.open();
  const filters = states.locateVisibleAmenityFace();
  await expect(filters).toBeVisible();
  const trigger = await readEdges(states.locateFilterTrigger(OPEN_SAMPLE));
  expect(isUnder(trigger, await readEdges(filters))).toBe(true);
});

test('F-10 AC-1: at 375 px «Фільтри» opens the closed filter bar', async ({ page }) => {
  await setViewport(page, Viewport.Mobile);
  const states = new SearchStatesPage(page);
  await states.open();
  await expect(states.locateAmenities()).toHaveCount(1);
  await states.locateFilterTrigger(CLOSED_SAMPLE).click();
  await expect(states.locateFilterTrigger(CLOSED_SAMPLE)).toHaveAttribute('aria-expanded', 'true');
  await expect(states.locateAmenities()).toHaveCount(FILTER_SAMPLES.length);
});

test('F-10 AC-1: at 375 px a second press of «Фільтри» closes the filters again', async ({
  page,
}) => {
  await setViewport(page, Viewport.Mobile);
  const states = new SearchStatesPage(page);
  await states.open();
  await states.locateFilterTrigger(CLOSED_SAMPLE).click();
  await expect(states.locateAmenities()).toHaveCount(FILTER_SAMPLES.length);
  await states.locateFilterTrigger(CLOSED_SAMPLE).click();
  await expect(states.locateFilterTrigger(CLOSED_SAMPLE)).toHaveAttribute('aria-expanded', 'false');
  await expect(states.locateAmenities()).toHaveCount(1);
});
