import { expect, test } from '@playwright/test';
import { FramePage } from './frame.page.ts';
import { CRUMB_HOTEL, CRUMB_HOTELS, CRUMB_ROOMS } from '../support/frame-texts.ts';

const TWO_STEPS = 0;
const THREE_STEPS = 1;
const FIRST_STEP = 0;
const LAST_OF_TWO = 1;
const LAST_OF_THREE = 2;
const STEPS_OF_TWO = 2;
const STEPS_OF_THREE = 3;
const SEPARATORS_OF_TWO = 1;
const SEPARATORS_OF_THREE = 2;

test('F-06 AC-1: two steps list the hotels step then the hotel', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(TWO_STEPS)).toHaveText([CRUMB_HOTELS, CRUMB_HOTEL]);
});

test('F-06 AC-1: three steps list the hotels step, the hotel and the rooms', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(THREE_STEPS)).toHaveText([
    CRUMB_HOTELS,
    CRUMB_HOTEL,
    CRUMB_ROOMS,
  ]);
});

test('F-06 AC-1: the steps before the last of two steps are links', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.crumbNavigations.nth(TWO_STEPS).getByRole('link')).toHaveText([CRUMB_HOTELS]);
  await expect(frame.locateCrumbLink(TWO_STEPS, CRUMB_HOTELS)).toHaveAttribute('href', /^\//);
});

test('F-06 AC-1: the steps before the last of three steps are links', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.crumbNavigations.nth(THREE_STEPS).getByRole('link')).toHaveText([
    CRUMB_HOTELS,
    CRUMB_HOTEL,
  ]);
});

test('F-06 AC-1: the last of two steps is the current page', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(TWO_STEPS).nth(LAST_OF_TWO)).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(frame.locateCrumbs(TWO_STEPS).nth(FIRST_STEP)).not.toHaveAttribute(
    'aria-current',
    /.+/
  );
});

test('F-06 AC-1: the last of three steps is the current page', async ({ page }) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(THREE_STEPS).nth(LAST_OF_THREE)).toHaveAttribute(
    'aria-current',
    'page'
  );
  await expect(frame.locateCrumbs(THREE_STEPS).nth(LAST_OF_THREE - 1)).not.toHaveAttribute(
    'aria-current',
    /.+/
  );
});

test('F-06 AC-1: two steps have one separator hidden from assistive technology', async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(TWO_STEPS)).toHaveCount(STEPS_OF_TWO);
  await expect(frame.locateStepsAndSeparators(TWO_STEPS)).toHaveCount(
    STEPS_OF_TWO + SEPARATORS_OF_TWO
  );
});

test('F-06 AC-1: three steps have two separators hidden from assistive technology', async ({
  page,
}) => {
  const frame = new FramePage(page);
  await frame.open();
  await expect(frame.locateCrumbs(THREE_STEPS)).toHaveCount(STEPS_OF_THREE);
  await expect(frame.locateStepsAndSeparators(THREE_STEPS)).toHaveCount(
    STEPS_OF_THREE + SEPARATORS_OF_THREE
  );
});
