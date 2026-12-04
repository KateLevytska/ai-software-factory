import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { CardSection, SCORE_COMPACT_TEXT, SCORE_DEFAULT_TEXT } from '../support/card-texts.ts';

const SCORE_VARIANTS = [
  {
    variant: 'default',
    text: SCORE_DEFAULT_TEXT,
    what: 'the number, its word and the number of reviews',
  },
  { variant: 'compact', text: SCORE_COMPACT_TEXT, what: 'the number alone' },
] as const;

SCORE_VARIANTS.forEach((row, index) => {
  test(`F-08 AC-1: the ${row.variant} ht-score shows ${row.what}`, async ({ page }) => {
    const cards = new CardsPage(page);
    await cards.open();
    await expect(cards.locateVariantHeading(CardSection.Score, row.variant)).toBeVisible();
    const scores = cards.locateSection(CardSection.Score).getByRole('paragraph');
    await expect(scores).toHaveCount(SCORE_VARIANTS.length);
    await expect(scores.nth(index)).toHaveText(row.text, { useInnerText: true });
  });
});
