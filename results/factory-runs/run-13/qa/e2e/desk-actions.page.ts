import { expect, type Locator, type Page } from '@playwright/test';
import { DESK_JOURNEY_TEXT } from '../support/desk-journey-texts.ts';
import { BookingChangePage } from './booking-change.page.ts';

/** What the actions of a desk card are named after: the guest whose booking it is («Підтвердити: Ім'я Прізвище»). */
const ACTION_NAME_SEPARATOR = ': ';

/** The actions of a card of `/reception`: the answers (confirm, ask to call, reject), the cancellation and the change, each with the question it asks first. */
export class DeskActionsPage {
  constructor(private readonly page: Page) {}

  /** The card of the booking whose guest has this last name. */
  locateCard(lastName: string): Locator {
    return this.page.getByRole('article').filter({ hasText: lastName });
  }

  /** The card's button by its word: the page names it after the guest («Підтвердити: Ім'я Прізвище»). */
  locateButton(lastName: string, word: string): Locator {
    return this.locateCard(lastName).getByRole('button', {
      name: new RegExp(`^${word}${ACTION_NAME_SEPARATOR}.*${lastName}`),
    });
  }

  /** The question dialog by its title. */
  locateQuestion(title: string): Locator {
    return this.page.getByRole('dialog', { name: title });
  }

  /** Chooses «Відхилити з причиною» of the card's menu: the question with the reason field. */
  async openRejectQuestion(lastName: string): Promise<Locator> {
    await this.chooseFromMenu(lastName, DESK_JOURNEY_TEXT.rejectMenuItem);
    return this.locateQuestion(DESK_JOURNEY_TEXT.rejectQuestion);
  }

  /** Opens the card's «Ще» menu. */
  async openMenu(lastName: string): Promise<void> {
    await this.locateButton(lastName, DESK_JOURNEY_TEXT.moreMenu).click();
  }

  /** Presses the question's action and waits until the question is gone. */
  private async answerQuestion(title: string, action: string): Promise<Locator> {
    const question = this.page.getByRole('dialog', { name: title });
    await question.getByRole('button', { name: action, exact: true }).click();
    await expect(question).toBeHidden();
    return question;
  }

  /** Opens the card's «Ще» menu and takes one of its items. */
  private async chooseFromMenu(lastName: string, item: string): Promise<void> {
    await this.locateButton(lastName, DESK_JOURNEY_TEXT.moreMenu).click();
    await this.page.getByRole('menuitem', { name: item }).click();
  }

  /** Confirms the booking: the card's «Підтвердити», then the question's. */
  async confirm(lastName: string): Promise<void> {
    await this.locateButton(lastName, DESK_JOURNEY_TEXT.confirmAction).click();
    await this.answerQuestion(DESK_JOURNEY_TEXT.confirmQuestion, DESK_JOURNEY_TEXT.confirmAction);
  }

  /** Asks the customer to call: the card's menu, then the question's «Попросити». */
  async askToCall(lastName: string): Promise<void> {
    await this.chooseFromMenu(lastName, DESK_JOURNEY_TEXT.callMenuItem);
    await this.answerQuestion(DESK_JOURNEY_TEXT.callQuestion, DESK_JOURNEY_TEXT.callAction);
  }

  /** Rejects the booking with a reason: the card's menu, the reason typed, the question's «Відхилити». */
  async reject(lastName: string, reason: string): Promise<void> {
    await this.chooseFromMenu(lastName, DESK_JOURNEY_TEXT.rejectMenuItem);
    const question = this.page.getByRole('dialog', { name: DESK_JOURNEY_TEXT.rejectQuestion });
    await question.getByRole('textbox', { name: DESK_JOURNEY_TEXT.rejectReasonLabel }).fill(reason);
    await this.answerQuestion(DESK_JOURNEY_TEXT.rejectQuestion, DESK_JOURNEY_TEXT.rejectAction);
  }

  /** Cancels the booking: the card's «Скасувати», then the question's. */
  async cancel(lastName: string): Promise<void> {
    await this.locateButton(lastName, DESK_JOURNEY_TEXT.cancelAction).click();
    await this.answerQuestion(DESK_JOURNEY_TEXT.cancelQuestion, DESK_JOURNEY_TEXT.cancelAction);
  }

  /** Changes the booking to another room of its hotel: the card's «Змінити», the room step, the room, the action and its question. */
  async moveToRoom(lastName: string, roomName: string): Promise<void> {
    await this.locateButton(lastName, DESK_JOURNEY_TEXT.changeAction).click();
    const form = new BookingChangePage(this.page);
    await form.waitToOpen();
    await this.page.getByRole('button', { name: DESK_JOURNEY_TEXT.changeRoomStep }).click();
    await form.chooseRoom(roomName);
    await form.saveAndConfirm();
  }
}
