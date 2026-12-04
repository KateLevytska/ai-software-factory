import type { Locator, Page } from '@playwright/test';
import { locateCardAction } from './reception.page.ts';
import { JOURNEY_TEXT } from '../support/customer-journey-texts.ts';
import { DESK_CHANGE_TEXT } from '../support/desk-change-texts.ts';

/** The question before a cancellation at the front desk, opened from a card's «Скасувати» (on the card, or in its «Ще» menu). */
export class DeskCancelPage {
  readonly question: Locator;
  readonly back: Locator;
  readonly confirm: Locator;

  constructor(private readonly page: Page) {
    this.question = page.getByRole('dialog', { name: JOURNEY_TEXT.cancelQuestion });
    this.back = this.question.getByRole('button', { name: DESK_CHANGE_TEXT.back, exact: true });
    this.confirm = this.question.getByRole('button', { name: JOURNEY_TEXT.cancel, exact: true });
  }

  /** Presses «Скасувати» on the card. */
  async ask(card: Locator): Promise<void> {
    await locateCardAction(card, JOURNEY_TEXT.cancel).click();
  }

  /** Opens the card's «Ще» menu and presses «Скасувати» in it. */
  async askFromMenu(card: Locator): Promise<void> {
    await card.getByRole('button', { name: DESK_CHANGE_TEXT.moreActions }).click();
    await this.page.getByRole('menuitem', { name: JOURNEY_TEXT.cancel }).click();
  }
}
