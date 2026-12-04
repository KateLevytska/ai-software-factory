import { expect, type Locator, type Page } from '@playwright/test';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { PROFILE_TEXT } from '../support/profile-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { PAGER_NAME } from '../support/tables-texts.ts';

/** My bookings on `/profile`: the three tabs, the cards and the questions and dialogs of a card's actions. */
export class MyBookingsPage {
  readonly heading: Locator;
  readonly cards: Locator;
  readonly dialog: Locator;
  readonly pager: Locator;

  constructor(private readonly page: Page) {
    this.pager = page.getByRole('navigation', { name: PAGER_NAME });
    this.heading = page.getByRole('heading', { name: PROFILE_TEXT.bookingsHeading });
    this.cards = page.getByRole('article');
    this.dialog = page.getByRole('dialog');
  }

  /** Opens the profile and waits until its bookings are there. */
  async open(): Promise<void> {
    await this.page.goto(AppRoute.Profile);
    await expect(this.heading).toBeVisible();
  }

  /** Opens a tab by its name and waits until it is the selected one. */
  async openTab(name: string): Promise<void> {
    const tab = this.page.getByRole('tab', { name });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  /** The card of a hotel's booking, by the hotel's name. */
  locateCard(hotelName: string): Locator {
    return this.cards.filter({
      has: this.page.getByRole('heading', { level: 3, name: hotelName }),
    });
  }

  /** A card's action by its word: the page names it after the hotel («Змінити <hotel>»). */
  locateAction(hotelName: string, word: string): Locator {
    return this.locateCard(hotelName).getByRole('button', { name: `${word} ${hotelName}` });
  }

  /** The card's «Відгук», which the page names «Відгук про <hotel>». */
  locateReviewButton(hotelName: string): Locator {
    return this.locateAction(hotelName, `${JOURNEY_TEXT.review} про`);
  }

  /** The card's link to the change form. */
  locateChangeLink(hotelName: string): Locator {
    return this.locateCard(hotelName).getByRole('link', {
      name: `${JOURNEY_TEXT.change} ${hotelName}`,
    });
  }

  /** Cancels a booking: the card's «Скасувати», then the question's «Скасувати». */
  async cancel(hotelName: string): Promise<void> {
    await this.locateAction(hotelName, JOURNEY_TEXT.cancel).click();
    const question = this.page.getByRole('dialog', { name: JOURNEY_TEXT.cancelQuestion });
    await question.getByRole('button', { name: JOURNEY_TEXT.cancel, exact: true }).click();
    await expect(question).toBeHidden();
  }

  /** Leaves a review of a stay with this many stars and no comment, through the card's «Відгук». */
  async enterReview(hotelName: string, stars: number): Promise<void> {
    await this.locateReviewButton(hotelName).click();
    const dialog = this.page.getByRole('dialog', { name: JOURNEY_TEXT.reviewDialog });
    await dialog.getByRole('radio', { name: new RegExp(`^${stars} із`) }).click();
    await dialog.getByRole('button', { name: JOURNEY_TEXT.reviewSend }).click();
    await expect(dialog).toBeHidden();
  }

  /** A toast's title (the words a toast announces itself by). */
  locateToast(title: string): Locator {
    return this.page.getByText(title, { exact: true });
  }
}
