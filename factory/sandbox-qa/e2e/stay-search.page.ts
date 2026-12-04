// The stay search screen as a user sees it: fields by label, actions by role (QA-UI-01).
import type { Page } from '@playwright/test';

export class StaySearchPage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  readonly checkIn = () => this.page.getByLabel('Check-in');
  readonly checkOut = () => this.page.getByLabel('Check-out');
  readonly guests = () => this.page.getByLabel('Guests');
  readonly search = () => this.page.getByRole('button', { name: 'Search' });

  async open(): Promise<void> {
    await this.page.goto('');
  }

  async searchStay(stay: { checkIn: string; checkOut: string }, guests: number): Promise<void> {
    await this.checkIn().fill(stay.checkIn);
    await this.checkOut().fill(stay.checkOut);
    await this.guests().fill(String(guests));
    await this.search().click();
  }
}
