import { expect, type Locator, type Page } from '@playwright/test';
import { LIST_REFRESH_TIMEOUT_MS } from '../support/desk-journey.ts';
import { DESK_JOURNEY_TEXT, buildBellName } from '../support/desk-journey-texts.ts';

/** The bell of the header and its list of notifications (notifications.md): the unread count, the rows and what opening one does. */
export class NotificationBellPage {
  readonly bell: Locator;
  readonly list: Locator;
  readonly readAll: Locator;
  readonly empty: Locator;

  constructor(private readonly page: Page) {
    this.bell = page.getByRole('banner').getByRole('button', { name: /^Сповіщення/ });
    this.list = page.getByRole('region', { name: 'Сповіщення' });
    this.readAll = this.list.getByRole('button', { name: 'Прочитати всі сповіщення' });
    this.empty = this.list.getByText(DESK_JOURNEY_TEXT.emptyBell);
  }

  /** Waits until the bell counts this many unread notifications (it reads the count every 15 seconds). */
  async expectUnread(count: number): Promise<void> {
    await expect(this.bell).toHaveAccessibleName(buildBellName(count), {
      timeout: LIST_REFRESH_TIMEOUT_MS,
    });
  }

  /** Opens the list and waits until it is on the page. */
  async open(): Promise<void> {
    await this.bell.click();
    await expect(this.list).toBeVisible();
  }

  /** The rows of the open list whose text holds `text`. */
  locateRows(text: string | RegExp): Locator {
    return this.list.getByRole('link').filter({ hasText: text });
  }

  /** Opens the list and then the row of a title: the page it leads to is the one of the booking. */
  async openRow(title: string): Promise<void> {
    await this.open();
    await this.locateRows(title).click();
  }
}
