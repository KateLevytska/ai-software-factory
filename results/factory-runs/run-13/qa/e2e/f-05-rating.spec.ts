import { expect, test } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { PRODUCT_CONFIG } from '../support/product.ts';
import {
  buildStarName,
  RATING_CHOSEN_VALUE,
  RATING_LOW_HINT,
  RatingState,
} from '../support/other-fields-texts.ts';

const { ratingMax } = PRODUCT_CONFIG.fields;
const RATING_STATES = [RatingState.None, RatingState.Low, RatingState.Chosen];

for (const state of RATING_STATES) {
  test(`F-05 AC-3: the rating in state ${RatingState[state]} has ${ratingMax} stars`, async ({
    page,
  }) => {
    const gallery = new DesignSystemPage(page);
    await gallery.open();
    await expect(gallery.locateRating(state).getByRole('radio')).toHaveCount(ratingMax);
    await expect(
      gallery.locateRating(state).getByRole('radio', { name: buildStarName(ratingMax) })
    ).toHaveCount(1);
  });
}

test('F-05 AC-3: no star is chosen in the none state', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(
    gallery.locateRating(RatingState.None).getByRole('radio', { checked: true })
  ).toHaveCount(0);
});

test('F-05 AC-3: a click on a star chooses it and shows its number of the maximum', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.None);
  await rating.getByRole('radio', { name: buildStarName(3) }).click();
  await expect(rating.getByRole('radio', { name: buildStarName(3) })).toBeChecked();
  await expect(rating.getByRole('radio', { checked: true })).toHaveCount(1);
  await expect(rating).toContainText(`3/${ratingMax}`);
});

test('F-05 AC-3: the chosen state shows its stars and the number of the maximum', async ({
  page,
}) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) })
  ).toBeChecked();
  await expect(rating).toContainText(`${RATING_CHOSEN_VALUE}/${ratingMax}`);
});

test('F-05 AC-3: the low rating shows the hint for few stars', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  await expect(gallery.locateRating(RatingState.Low)).toHaveAccessibleDescription(RATING_LOW_HINT);
});

test('F-05 AC-3: ArrowRight chooses the next star and moves the focus to it', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE + 1) })
  ).toBeChecked();
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE + 1) })
  ).toBeFocused();
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) })
  ).not.toBeChecked();
});

test('F-05 AC-3: ArrowLeft chooses the previous star', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE - 1) })
  ).toBeChecked();
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE - 1) })
  ).toBeFocused();
});

test('F-05 AC-3: ArrowDown chooses the next star', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE + 1) })
  ).toBeChecked();
});

test('F-05 AC-3: ArrowUp chooses the previous star', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) }).focus();
  await page.keyboard.press('ArrowUp');
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE - 1) })
  ).toBeChecked();
});

test('F-05 AC-3: only the chosen star is a tab stop', async ({ page }) => {
  const gallery = new DesignSystemPage(page);
  await gallery.open();
  const rating = gallery.locateRating(RatingState.Chosen);
  await expect(
    rating.getByRole('radio', { name: buildStarName(RATING_CHOSEN_VALUE) })
  ).toHaveAttribute('tabindex', '0');
  await expect(rating.getByRole('radio', { name: buildStarName(1) })).toHaveAttribute(
    'tabindex',
    '-1'
  );
});
