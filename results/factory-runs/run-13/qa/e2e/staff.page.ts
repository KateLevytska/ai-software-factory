import { expect, type Locator, type Page } from '@playwright/test';
import { createBrowserSession } from '../support/browser-session.ts';
import { failNextRequest, lockNextRequest, isApiUrl } from '../support/network.ts';
import { ShellRoute } from '../support/routes.ts';
import type { StaffRoom } from '../support/staff-cast.ts';
import { StaffAction } from '../support/staff-status.ts';
import {
  ACTION_WORDS,
  buildStaffCount,
  STAFF_LIST_PATH,
  STAFF_TEXT,
} from '../support/staff-texts.ts';

const OUTSIDE_THE_DIALOG_PX = 2;

/** Whether a request is the page's read of the staff list: the list itself, not an action's address. */
function isStaffListRequest(url: URL): boolean {
  return isApiUrl(url) && url.pathname === STAFF_LIST_PATH;
}

/**
 * The admin's staff page `/admin/staff`: its head, the tabs, the search and the status filter, the
 * rows by e-mail, the selection bar and its actions, the question before each action, the toasts
 * and the dialog that adds an account. The list is of every account the product has, other tests'
 * included; `showOnly` types the test's own word into the search, so a test sees its own accounts.
 */
export class StaffListPage {
  readonly heading: Locator;
  readonly addButton: Locator;
  readonly staffTab: Locator;
  readonly archiveTab: Locator;
  readonly search: Locator;
  readonly statusFilter: Locator;
  readonly table: Locator;
  readonly pager: Locator;
  readonly nextPage: Locator;
  readonly selectionCount: Locator;
  readonly clearSelection: Locator;
  readonly loading: Locator;
  readonly emptyTitle: Locator;
  readonly archiveEmptyTitle: Locator;
  readonly resetButton: Locator;
  readonly errorState: Locator;
  readonly retry: Locator;
  readonly addDialog: Locator;
  readonly emailField: Locator;
  readonly roleField: Locator;
  readonly hotelField: Locator;
  readonly addSubmit: Locator;
  readonly addCancel: Locator;
  readonly addedToast: Locator;
  private readonly main: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole('main');
    this.heading = this.main.getByRole('heading', { level: 1, name: STAFF_TEXT.heading });
    this.addButton = this.main.getByRole('button', { name: STAFF_TEXT.add, exact: true });
    this.staffTab = this.main.getByRole('tab', { name: STAFF_TEXT.staffTab });
    this.archiveTab = this.main.getByRole('tab', { name: STAFF_TEXT.archiveTab });
    this.search = this.main.getByRole('textbox', { name: STAFF_TEXT.searchLabel });
    this.statusFilter = this.main.getByRole('combobox', { name: STAFF_TEXT.statusFilter });
    this.table = this.main.getByRole('table');
    this.pager = this.main.getByRole('navigation', { name: STAFF_TEXT.pagerName });
    this.nextPage = this.pager.getByRole('button', { name: STAFF_TEXT.pagerNext });
    this.selectionCount = this.main
      .getByRole('status')
      .filter({ hasText: STAFF_TEXT.selectedPrefix });
    this.clearSelection = this.main.getByRole('button', { name: STAFF_TEXT.clearSelection });
    this.loading = this.main.getByRole('status').filter({ hasText: STAFF_TEXT.loading });
    this.emptyTitle = this.main.getByRole('heading', { name: STAFF_TEXT.emptyTitle });
    this.archiveEmptyTitle = this.main.getByRole('heading', { name: STAFF_TEXT.archiveEmptyTitle });
    this.resetButton = this.main.getByRole('button', { name: STAFF_TEXT.reset });
    this.errorState = this.main.getByRole('alert').filter({ hasText: STAFF_TEXT.errorTitle });
    this.retry = this.errorState.getByRole('button', { name: STAFF_TEXT.retry });
    this.addDialog = page.getByRole('dialog', { name: STAFF_TEXT.addTitle });
    this.emailField = this.addDialog.getByRole('textbox', { name: STAFF_TEXT.emailLabel });
    this.roleField = this.addDialog.getByRole('combobox', { name: STAFF_TEXT.roleLabel });
    this.hotelField = this.addDialog.getByRole('combobox', { name: STAFF_TEXT.hotelLabel });
    this.addSubmit = this.addDialog.getByRole('button', { name: STAFF_TEXT.add, exact: true });
    this.addCancel = this.addDialog.getByRole('button', { name: STAFF_TEXT.cancel, exact: true });
    this.addedToast = page.getByRole('status').filter({ hasText: STAFF_TEXT.addedTitle });
  }

  /** Puts the room's admin into the browser and opens the page. */
  async openAs(room: StaffRoom): Promise<void> {
    await createBrowserSession(this.page, room.session);
    await this.page.goto(ShellRoute.AdminStaff);
  }

  /** Opens the page as the room's admin, types the room's word into the search and waits until the page lists `count` accounts. */
  async openShowing(room: StaffRoom, count: number): Promise<void> {
    await this.openAs(room);
    await this.showOnly(room.word, count);
  }

  /** Types the text into the search and waits until the count says `count` accounts are listed. */
  async showOnly(text: string, count: number): Promise<void> {
    await this.search.fill(text);
    await expect(this.locateText(buildStaffCount(count))).toBeVisible();
  }

  /** A text of the page's main part, exactly. */
  locateText(text: string): Locator {
    return this.main.getByText(text, { exact: true });
  }

  /** The rows of the body of the table (not its header). */
  locateRows(): Locator {
    return this.table.getByRole('rowgroup').nth(1).getByRole('row');
  }

  /** The row of the account with the e-mail. */
  locateRow(email: string): Locator {
    return this.locateRows().filter({ hasText: email });
  }

  /** The checkbox that selects the account's row. */
  locateCheckbox(email: string): Locator {
    return this.table.getByRole('checkbox', { name: email });
  }

  /** The header of a column of the table. */
  locateColumn(name: string): Locator {
    return this.table.getByRole('columnheader', { name });
  }

  /** The e-mails of the page's rows, in the order the page shows them. */
  async readEmails(): Promise<string[]> {
    return this.locateRows().evaluateAll(rows =>
      rows.map(row => row.querySelectorAll('td')[2]?.textContent?.trim() ?? '')
    );
  }

  /** Selects the accounts' rows. */
  async select(emails: string[]): Promise<void> {
    for (const email of emails) await this.locateCheckbox(email).check();
  }

  /** The button of an action on the selection bar. */
  locateAction(action: StaffAction): Locator {
    return this.main.getByRole('button', { name: ACTION_WORDS[action].button, exact: true });
  }

  /** The question that asks before an action, by its title. */
  locateQuestion(title: string | RegExp): Locator {
    return this.page.getByRole('dialog', { name: title });
  }

  /** Selects the accounts, presses the action and waits for its question; returns it. */
  async ask(action: StaffAction, emails: string[]): Promise<Locator> {
    await this.select(emails);
    await this.locateAction(action).click();
    const question = this.locateQuestion(ACTION_WORDS[action].anyQuestion);
    await expect(question).toBeVisible();
    return question;
  }

  /** Answers the question of an action with its own word. */
  async confirm(action: StaffAction): Promise<void> {
    await this.page
      .getByRole('dialog')
      .getByRole('button', { name: ACTION_WORDS[action].button, exact: true })
      .click();
  }

  /** Clicks on the page beside the dialog, on its backdrop. */
  async closeDialogByClickingOutside(): Promise<void> {
    await this.page.mouse.click(OUTSIDE_THE_DIALOG_PX, OUTSIDE_THE_DIALOG_PX);
  }

  /** Presses Escape. */
  async closeDialogWithEscape(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  /** The toast of a success with the title. */
  locateDone(title: string): Locator {
    return this.page.getByRole('status').filter({ hasText: title });
  }

  /** The toast of a refusal with the title. */
  locateRefusal(title: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: title });
  }

  /** Chooses an option of a closed list the field opens. */
  async choose(field: Locator, option: string): Promise<void> {
    await field.click();
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }

  /** Chooses a hotel of the dialog's list by searching it by name. */
  async chooseHotel(name: string): Promise<void> {
    await this.hotelField.click();
    await this.page.getByRole('searchbox', { name: STAFF_TEXT.hotelSearch }).fill(name);
    await this.page.getByRole('option', { name, exact: true }).click();
  }

  /** Opens the dialog that adds an account and waits for it. */
  async openAddDialog(): Promise<void> {
    await this.addButton.click();
    await expect(this.addDialog).toBeVisible();
  }

  /** Fills the dialog's fields: the e-mail, the role from its list and, for a receptionist, the hotel from its list. */
  async enterAddForm(form: { email: string; role: string; hotel?: string }): Promise<void> {
    await this.emailField.fill(form.email);
    await this.choose(this.roleField, form.role);
    if (form.hotel) await this.chooseHotel(form.hotel);
  }

  /** The reason the dialog shows at a field. */
  locateFieldReason(text: string): Locator {
    return this.addDialog.getByText(text, { exact: true });
  }

  /** Answers the page's next read of the list with a failure (the ones after it are the API's). */
  async failNextListRequest(): Promise<void> {
    await failNextRequest(this.page, isStaffListRequest);
  }

  /** Holds the page's next read of the list until the returned function is called. */
  async holdNextListRequest(): Promise<() => void> {
    return lockNextRequest(this.page, isStaffListRequest);
  }
}
