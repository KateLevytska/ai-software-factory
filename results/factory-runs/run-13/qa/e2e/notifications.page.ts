import { expect, type Locator, type Page } from '@playwright/test';
import type { Session } from '../support/accounts.ts';
import { createBrowserSession } from '../support/browser-session.ts';
import { buildBellName } from '../support/desk-journey-texts.ts';
import { NOTIFICATION_TEXT } from '../support/notification-texts.ts';

/** The bell in the header and the list it opens (DEF-UI-03). */
export class NotificationsPage {
  readonly bell: Locator;
  readonly panel: Locator;
  readonly rows: Locator;
  readonly readAll: Locator;
  readonly more: Locator;
  readonly retry: Locator;
  readonly emptyTitle: Locator;
  readonly error: Locator;
  readonly loading: Locator;
  private readonly header: Locator;

  constructor(private readonly page: Page) {
    this.header = page.getByRole('banner');
    this.bell = this.header.getByRole('button', { name: new RegExp(`^${NOTIFICATION_TEXT.bell}`) });
    this.panel = page.getByRole('region', { name: NOTIFICATION_TEXT.panel });
    this.rows = this.panel.getByRole('link');
    this.readAll = this.panel.getByRole('button', { name: NOTIFICATION_TEXT.readAll });
    this.more = this.panel.getByRole('button', { name: NOTIFICATION_TEXT.more });
    this.retry = this.panel.getByRole('button', { name: NOTIFICATION_TEXT.retry });
    this.emptyTitle = this.panel.getByText(NOTIFICATION_TEXT.emptyTitle);
    this.error = this.panel.getByRole('alert');
    this.loading = this.panel.getByRole('status');
  }

  /** Puts the session into the browser, opens `route` and waits for the header. */
  async openAs(session: Session, route: string): Promise<void> {
    await createBrowserSession(this.page, session);
    await this.page.goto(route);
    await expect(this.header).toBeVisible();
  }

  /** Presses the bell and waits for its list. */
  async openList(): Promise<void> {
    await this.bell.click();
    await expect(this.panel).toBeVisible();
  }

  /** The bell as the page names it while `count` notifications are unread. */
  locateBellWithCount(count: number): Locator {
    return this.header.getByRole('button', { name: buildBellName(count), exact: true });
  }

  /** The bell as the page names it when nothing is unread. */
  locateBellWithoutCount(): Locator {
    return this.locateBellWithCount(0);
  }

  /** The row whose words hold `text`. */
  locateRow(text: string | RegExp): Locator {
    return this.rows.filter({ hasText: text });
  }
}
