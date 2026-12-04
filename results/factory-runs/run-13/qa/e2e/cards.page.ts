import { expect, type Locator, type Page } from '@playwright/test';
import { ActionKind, type CardAction, type CardSection } from '../support/card-texts.ts';
import { GALLERY_HEADING } from '../support/design-system-texts.ts';
import { readFormattedPrice } from '../support/prices.ts';
import { GalleryRoute } from '../support/routes.ts';

/** The card components of the gallery at /design-system: one region per component, each variant drawn in it. */
export class CardsPage {
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: GALLERY_HEADING });
  }

  async open(): Promise<void> {
    await this.page.goto(GalleryRoute.DesignSystem);
    await expect(this.heading).toBeVisible();
  }

  /**
   * An amount as the product writes a price (DEF-PRC-01): the browser's own Intl in the locale and currency
   * of PRODUCT_CONFIG.identity, as the shared price formatter writes it: a whole amount without kopiykas, a fractional one with two.
   */
  readPrice(amount: number): Promise<string> {
    return readFormattedPrice(this.page, amount, { whole: true });
  }

  locateSection(section: CardSection): Locator {
    return this.page.getByRole('region', { name: section, exact: true });
  }

  /** The name the gallery gives a variant: the level 3 heading above it. */
  locateVariantHeading(section: CardSection, name: string): Locator {
    return this.locateSection(section).getByRole('heading', { level: 3, name, exact: true });
  }

  /** Every card (`article`) of a section, in the gallery's order. */
  locateCards(section: CardSection): Locator {
    return this.locateSection(section).getByRole('article');
  }

  /** One card of a section: its place in the gallery's order. */
  locateCard(section: CardSection, index: number): Locator {
    return this.locateCards(section).nth(index);
  }

  /** The lists of a section (a variant each, in the gallery's order). */
  locateLists(section: CardSection): Locator {
    return this.locateSection(section).getByRole('list');
  }

  /** The action a card carries: a link or a button, by the name the user reads. */
  locateAction(card: Locator, action: CardAction): Locator {
    const role = action.kind === ActionKind.Link ? 'link' : 'button';
    return card.getByRole(role, { name: action.name, exact: true });
  }

  /** The picture of a card that has no text alternative: a decorative one (the mosaic card's photo). */
  locateDecorativePicture(card: Locator): Locator {
    return card.getByRole('presentation');
  }
}
