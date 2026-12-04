import { expect, test } from '@playwright/test';
import { CardsPage } from './cards.page.ts';
import { AMENITIES, AmenityVariant, CardSection } from '../support/card-texts.ts';

const VARIANTS = [AmenityVariant.Default, AmenityVariant.Tiles, AmenityVariant.Features];

VARIANTS.forEach((variant, index) => {
  test(`F-08 AC-1: the ${variant} ht-amenity-list shows its amenities, each as a list item`, async ({
    page,
  }) => {
    const cards = new CardsPage(page);
    await cards.open();
    await expect(cards.locateVariantHeading(CardSection.AmenityList, variant)).toBeVisible();
    await expect(cards.locateLists(CardSection.AmenityList)).toHaveCount(VARIANTS.length);
    await expect(
      cards.locateLists(CardSection.AmenityList).nth(index).getByRole('listitem')
    ).toHaveText([...AMENITIES[variant]]);
  });
});
