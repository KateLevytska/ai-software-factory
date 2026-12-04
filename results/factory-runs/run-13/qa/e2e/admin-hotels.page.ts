import { expect, type Locator, type Page } from '@playwright/test';
import { AccountRole } from '../support/accounts.ts';
import { ADMIN_HOTELS_LIST_PATH, ADMIN_HOTELS_TEXT } from '../support/admin-hotels-texts.ts';
import type { BrowserVisit } from '../support/admin-rooms.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { AppRoute } from '../support/routes.ts';
import { failNextRequest, lockNextRequest, isApiUrl } from '../support/network.ts';

/** Whether a request is the page's read of the hotels: the list, not a hotel's own address. */
function isListRequest(url: URL): boolean {
  return isApiUrl(url) && url.pathname === ADMIN_HOTELS_LIST_PATH;
}

/**
 * The admin's hotels page `/admin/hotels`: its head, its rows by hotel name, the actions of a
 * row, the pager, the question before a deletion and its toasts. The list is of every hotel the
 * product has, other tests' included; `showOnly` makes the page's own read of the list ask the
 * API for the hotels a name starts with (the contract's `query`), so a test sees its own hotels.
 */
export class AdminHotelsPage {
  readonly heading: Locator;
  readonly addLink: Locator;
  readonly rows: Locator;
  readonly pager: Locator;
  readonly nextPage: Locator;
  readonly previousPage: Locator;
  readonly loading: Locator;
  readonly emptyTitle: Locator;
  readonly errorState: Locator;
  readonly retry: Locator;
  readonly dialog: Locator;
  readonly confirmDeletion: Locator;
  readonly cancelDeletion: Locator;
  readonly closeDialog: Locator;
  readonly deletedToast: Locator;
  readonly refusedToast: Locator;
  private readonly main: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 1, name: ADMIN_HOTELS_TEXT.heading });
    this.addLink = this.main.getByRole('link', { name: ADMIN_HOTELS_TEXT.add });
    this.rows = this.main.getByRole('article');
    this.pager = this.main.getByRole('navigation', { name: ADMIN_HOTELS_TEXT.pagerName });
    this.nextPage = this.pager.getByRole('button', { name: ADMIN_HOTELS_TEXT.pagerNext });
    this.previousPage = this.pager.getByRole('button', { name: ADMIN_HOTELS_TEXT.pagerPrevious });
    this.loading = this.main.getByRole('status').filter({ hasText: ADMIN_HOTELS_TEXT.loading });
    this.emptyTitle = this.main.getByRole('heading', { name: ADMIN_HOTELS_TEXT.emptyTitle });
    this.errorState = this.main
      .getByRole('alert')
      .filter({ hasText: ADMIN_HOTELS_TEXT.errorTitle });
    this.retry = this.errorState.getByRole('button', { name: ADMIN_HOTELS_TEXT.retry });
    this.dialog = page.getByRole('dialog', { name: ADMIN_HOTELS_TEXT.dialogTitle });
    this.confirmDeletion = this.dialog.getByRole('button', {
      name: ADMIN_HOTELS_TEXT.remove,
      exact: true,
    });
    this.cancelDeletion = this.dialog.getByRole('button', {
      name: ADMIN_HOTELS_TEXT.dialogCancel,
      exact: true,
    });
    this.closeDialog = this.dialog.getByRole('button', { name: ADMIN_HOTELS_TEXT.dialogClose });
    this.deletedToast = page
      .getByRole('status')
      .filter({ hasText: ADMIN_HOTELS_TEXT.deletedTitle });
    this.refusedToast = page.getByRole('alert').filter({ hasText: ADMIN_HOTELS_TEXT.refusedTitle });
  }

  /** The head's count of hotels: «1 готель», «11 готелів». */
  locateCount(text: string): Locator {
    return this.main.getByText(text, { exact: true });
  }

  /** The row of the hotel with the name. */
  locateRow(name: string): Locator {
    return this.rows.filter({
      has: this.page.getByRole('heading', { level: 2, name, exact: true }),
    });
  }

  /** The «Номери» link of the hotel's row. */
  locateRoomsLink(name: string): Locator {
    return this.page.getByRole('link', { name: `${ADMIN_HOTELS_TEXT.rooms} ${name}`, exact: true });
  }

  /** The «Змінити» link of the hotel's row. */
  locateChangeLink(name: string): Locator {
    return this.page.getByRole('link', {
      name: `${ADMIN_HOTELS_TEXT.change} ${name}`,
      exact: true,
    });
  }

  /** The «Видалити» button of the hotel's row. */
  locateRemoveButton(name: string): Locator {
    return this.page.getByRole('button', {
      name: `${ADMIN_HOTELS_TEXT.remove} ${name}`,
      exact: true,
    });
  }

  /** The names of the hotels on the page, in the order the page shows them. */
  locateNames(): Locator {
    return this.rows.getByRole('heading', { level: 2 });
  }

  /** Makes the page's reads of the list ask for the hotels whose name or city has `query`. */
  async showOnly(query: string): Promise<void> {
    await this.page.route(isListRequest, async route => {
      const url = new URL(route.request().url());
      url.searchParams.set('query', query);
      await route.fallback({ url: url.toString() });
    });
  }

  /** Answers the page's next read of the list with a failure (the ones after it are the API's). */
  async failNextListRequest(): Promise<void> {
    await failNextRequest(this.page, isListRequest);
  }

  /** Holds the page's next read of the list until the returned function is called. */
  async holdNextListRequest(): Promise<() => void> {
    return lockNextRequest(this.page, isListRequest);
  }

  /** Puts a new user of the role into the browser and opens the page; the user's own area may be what opens. */
  async openAs(visit: BrowserVisit, role: AccountRole): Promise<void> {
    await createBrowserUserSession({ page: this.page, ...visit }, role);
    await this.page.goto(AppRoute.AdminHotels);
  }

  /** Puts a new admin into the browser and opens the page, which lists only the hotels whose name or city has `query`. */
  async openAsAdminShowing(visit: BrowserVisit, query: string): Promise<void> {
    await this.showOnly(query);
    await this.openAs(visit, AccountRole.Admin);
  }

  /** The id of the hotel with the name, read from the address of its «Змінити» link in the list. */
  async readHotelId(name: string): Promise<string> {
    await this.showOnly(name);
    await this.page.goto(AppRoute.AdminHotels);
    await expect(this.locateRow(name)).toBeVisible();
    const href = await this.locateChangeLink(name).getAttribute('href');
    return href?.split('/').pop() ?? '';
  }

  /** Presses «Видалити» of the hotel's row and waits for the question. */
  async askToRemove(name: string): Promise<void> {
    await this.locateRemoveButton(name).click();
    await expect(this.dialog).toBeVisible();
  }
}
