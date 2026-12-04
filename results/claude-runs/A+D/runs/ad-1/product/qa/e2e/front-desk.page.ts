import type { Locator, Page } from '@playwright/test';

/** What the front desk says. */
export const DESK_TEXT = {
  confirm: 'Підтвердити',
  confirmed: 'Бронювання підтверджено.',
  confirmedState: 'Підтверджено',
  confirmQuestion: 'Підтвердити бронювання?',
  moreActions: 'Інші дії',
  reject: 'Відхилити',
  reason: 'Причина',
  rejected: 'Бронювання відхилено.',
} as const;

/** The receptionist's bookings. */
export class FrontDeskPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async open(): Promise<void> {
    await this.page.goto('reception');
  }

  /** The card of a booking by its guest's name. */
  findBookingCard(guestName: string): Locator {
    return this.page.getByRole('article').filter({ hasText: guestName });
  }

  /** Confirms a booking and answers the question it asks first. */
  async confirm(guestName: string): Promise<void> {
    await this.findBookingCard(guestName).getByRole('button', { name: DESK_TEXT.confirm }).click();
    await this.page
      .getByRole('alertdialog', { name: DESK_TEXT.confirmQuestion })
      .getByRole('button', { name: DESK_TEXT.confirm })
      .click();
  }

  /** Rejects a booking with a reason typed in its dialog. */
  async reject(guestName: string, reason: string): Promise<void> {
    await this.findBookingCard(guestName)
      .getByRole('button', { name: DESK_TEXT.moreActions })
      .click();
    await this.page.getByRole('menuitem', { name: DESK_TEXT.reject }).click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel(DESK_TEXT.reason).fill(reason);
    await dialog.getByRole('button', { name: DESK_TEXT.reject }).click();
  }
}
