import type { Locator, Page } from '@playwright/test';

/** What the profile's My bookings says. */
export const MY_BOOKINGS_TEXT = {
  cancel: 'Скасувати',
  cancelled: 'Бронювання скасовано.',
  cancelledTab: 'Скасовані',
  cancelledState: 'Скасовано',
  confirmTitle: 'Скасувати бронювання?',
} as const;

/** The profile page with My bookings. */
export class ProfilePage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async open(): Promise<void> {
    await this.page.goto('profile');
  }

  /** The card of a booking by its hotel's name. */
  findBookingCard(hotelName: string): Locator {
    return this.page.getByRole('article').filter({ hasText: hotelName });
  }

  /** Cancels a booking and answers the question it asks first. */
  async cancelBooking(hotelName: string): Promise<void> {
    await this.findBookingCard(hotelName)
      .getByRole('button', { name: MY_BOOKINGS_TEXT.cancel })
      .click();
    await this.page
      .getByRole('alertdialog', { name: MY_BOOKINGS_TEXT.confirmTitle })
      .getByRole('button', { name: MY_BOOKINGS_TEXT.cancel })
      .click();
  }

  async openTab(name: string): Promise<void> {
    await this.page.getByRole('tab', { name }).click();
  }
}
