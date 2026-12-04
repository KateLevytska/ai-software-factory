import { expect, type Locator, type Page } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_ROOMS_TEXT } from '../support/admin-rooms-texts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import type { BrowserVisit } from '../support/admin-rooms.ts';
import { failNextRequest, isApiUrl } from '../support/network.ts';
import { buildHotelRoomsRoute } from '../support/admin-hotels-texts.ts';

/** The admin's rooms page `/admin/hotels/:id/rooms`: the head, the rows by room name, their actions, the question before a deletion and its toasts. */
export class AdminRoomsPage {
  private readonly main: Locator;
  readonly deletedToast: Locator;
  readonly refusedToast: Locator;
  readonly heading: Locator;
  readonly count: Locator;
  readonly rows: Locator;
  readonly backLink: Locator;
  readonly addLink: Locator;
  readonly dialog: Locator;
  readonly confirmDeletion: Locator;
  readonly cancelDeletion: Locator;
  readonly closeDialog: Locator;
  readonly errorState: Locator;
  readonly retry: Locator;
  readonly emptyTitle: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 1, name: ADMIN_ROOMS_TEXT.heading });
    this.count = this.main.getByRole('status');
    this.backLink = this.main.getByRole('link', { name: ADMIN_ROOMS_TEXT.back, exact: true });
    this.addLink = this.main.getByRole('link', { name: ADMIN_ROOMS_TEXT.add, exact: true });
    this.rows = this.main.getByRole('article');
    this.emptyTitle = this.main.getByRole('heading', { name: ADMIN_ROOMS_TEXT.emptyTitle });
    this.errorState = this.main.getByRole('alert').filter({ hasText: ADMIN_ROOMS_TEXT.errorTitle });
    this.retry = this.errorState.getByRole('button', { name: ADMIN_ROOMS_TEXT.retry });
    this.dialog = page.getByRole('dialog', { name: ADMIN_ROOMS_TEXT.dialogTitle });
    this.confirmDeletion = this.dialog.getByRole('button', {
      name: ADMIN_ROOMS_TEXT.remove,
      exact: true,
    });
    this.cancelDeletion = this.dialog.getByRole('button', {
      name: ADMIN_ROOMS_TEXT.dialogCancel,
      exact: true,
    });
    this.closeDialog = this.dialog.getByRole('button', { name: ADMIN_ROOMS_TEXT.dialogClose });
    this.deletedToast = page.getByRole('status').filter({ hasText: ADMIN_ROOMS_TEXT.deletedTitle });
    this.refusedToast = page.getByRole('alert').filter({ hasText: ADMIN_ROOMS_TEXT.refusedTitle });
  }

  /** Opens the rooms of the hotel (the browser already holds a session) and waits for the head. */
  async open(hotelId: string): Promise<void> {
    await this.page.goto(buildHotelRoomsRoute(hotelId));
    await expect(this.heading).toBeVisible();
  }

  /** The row of the room with the name. */
  locateRow(name: string): Locator {
    return this.rows.filter({
      has: this.page.getByRole('heading', { level: 2, name, exact: true }),
    });
  }

  /** The names of the rooms on the page, in the order the page shows them. */
  locateNames(): Locator {
    return this.rows.getByRole('heading', { level: 2 });
  }

  /** The «Змінити» link of the room's row. */
  locateChangeLink(name: string): Locator {
    return this.page.getByRole('link', { name: `${ADMIN_ROOMS_TEXT.change} ${name}`, exact: true });
  }

  /** The «Видалити» button of the room's row. */
  locateRemoveButton(name: string): Locator {
    return this.page.getByRole('button', {
      name: `${ADMIN_ROOMS_TEXT.remove} ${name}`,
      exact: true,
    });
  }

  /** Answers the page's next read of the hotel's rooms with a failure (the ones after it are the API's). */
  async failNextListRequest(hotelId: string): Promise<void> {
    await failNextRequest(
      this.page,
      url => isApiUrl(url) && url.pathname === `/admin/hotels/${hotelId}/rooms`
    );
  }

  /** Puts a new user of the role into the browser and opens the hotel's rooms; the user's own area may be what opens. */
  async openAs(visit: BrowserVisit, role: AccountRole, hotelId: string): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, role);
    await this.page.goto(buildHotelRoomsRoute(hotelId));
  }

  /** Puts a new admin into the browser and opens the hotel's rooms. */
  async openAsAdmin(visit: BrowserVisit, hotelId: string): Promise<void> {
    await this.openAs(visit, AccountRole.Admin, hotelId);
  }

  /** Presses «Видалити» of the room's row and waits for the question. */
  async askToRemove(name: string): Promise<void> {
    await this.locateRemoveButton(name).click();
    await expect(this.dialog).toBeVisible();
  }
}
