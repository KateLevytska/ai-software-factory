import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { CARD_CONTENT, CARD_VARIANTS, CardSection } from '../support/card-texts.ts';

for (const variant of CARD_VARIANTS) {
  test(`F-08 AC-1: the gallery shows ht-card in the ${variant} variant`, async ({ page }) => {
    const cards = new CardsPage(page);
    await cards.open();
    await expect(cards.locateVariantHeading(CardSection.Card, variant)).toBeVisible();
  });
}

test('F-08 AC-1: each ht-card variant holds its content', async ({ page }) => {
  const cards = new CardsPage(page);
  await cards.open();
  await expect(cards.locateSection(CardSection.Card).getByText(CARD_CONTENT)).toHaveCount(
    CARD_VARIANTS.length
  );
});
