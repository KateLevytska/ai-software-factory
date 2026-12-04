import { expect, type Locator, type Page } from '@playwright/test';
import { ShellRoute } from '../support/routes.ts';

/** The home page `/`: the popular hotels' mosaic, each hotel a card (`article`) in a cell (`listitem`) of it. */
export class HomePage {
  readonly cards: Locator;
  readonly cells: Locator;
  /** The mosaic itself: the list the cells belong to. */
  readonly mosaic: Locator;

  constructor(private readonly page: Page) {
    this.cards = page.getByRole('article');
    this.cells = page.getByRole('listitem').filter({ has: page.getByRole('article') });
    this.mosaic = page.getByRole('list').filter({ has: page.getByRole('article') });
  }

  async open(): Promise<void> {
    await this.page.goto(ShellRoute.Home);
    await expect(this.cards.first()).toBeVisible();
  }

  /** The card at a place of the mosaic, in the order the page shows them. */
  locateCard(index: number): Locator {
    return this.cards.nth(index);
  }

  /** The cell of the mosaic that holds the card at that place. */
  locateCell(index: number): Locator {
    return this.cells.nth(index);
  }
}
