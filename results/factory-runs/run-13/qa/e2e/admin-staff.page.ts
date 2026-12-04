import { expect, type Locator, type Page } from '@playwright/test';
import { AccountRole, AccountStatus } from '../support/accounts.ts';
import { ROLE_WORD } from '../support/header-texts.ts';
import { chooseFromList } from '../support/list-fields.ts';
import { ShellRoute } from '../support/routes.ts';
import { STAFF_TEXT, STATUS_WORD } from '../support/staff-texts.ts';

/** The staff page `/admin/staff`: the tabs, the table found by e-mail, the add dialog and the actions on selected accounts. */
export class AdminStaffPage {
  readonly heading: Locator;
  readonly dialog: Locator;
  readonly addButton: Locator;
  readonly addInDialog: Locator;
  readonly selectionBar: Locator;
  readonly statusFilter: Locator;
  private readonly search: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1, name: STAFF_TEXT.heading });
    this.dialog = page.getByRole('dialog');
    this.addButton = page.getByRole('button', { name: STAFF_TEXT.add, exact: true });
    this.addInDialog = this.dialog.getByRole('button', { name: STAFF_TEXT.add, exact: true });
    this.selectionBar = page.getByText(/Вибрано\s+\d+\s+з\s+\d+/).first();
    this.statusFilter = page.getByRole('combobox', { name: STAFF_TEXT.statusFilter });
    this.search = page.getByRole('textbox', { name: STAFF_TEXT.searchLabel });
  }

  /** Opens the page and waits for its head. */
  async open(): Promise<void> {
    await this.page.goto(ShellRoute.AdminStaff);
    await expect(this.heading).toBeVisible();
  }

  /** Opens a tab (staff or archive) by its word. */
  async openTab(name: string): Promise<void> {
    const tab = this.page.getByRole('tab', { name });
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  /** Presses «Додати» and waits for the dialog. */
  async openAddDialog(): Promise<void> {
    await this.addButton.click();
    await expect(this.dialog).toBeVisible();
  }

  /** The e-mail field of the add dialog. */
  locateDialogEmail(): Locator {
    return this.dialog.getByRole('textbox', { name: STAFF_TEXT.emailLabel });
  }

  /** Chooses the role of the add dialog by its word. */
  async chooseRole(role: string): Promise<void> {
    await this.dialog.getByRole('combobox', { name: STAFF_TEXT.roleLabel }).click();
    await this.page.getByRole('option', { name: role, exact: true }).click();
  }

  /** Adds a receptionist of a hotel through the dialog: e-mail, role and hotel chosen as a person does. */
  async addReceptionist(email: string, hotelName: string): Promise<void> {
    await this.openAddDialog();
    await this.locateDialogEmail().fill(email);
    await this.chooseRole(ROLE_WORD[AccountRole.Receptionist]);
    await this.dialog.getByRole('combobox', { name: STAFF_TEXT.hotelLabel }).click();
    await this.page.keyboard.type(hotelName);
    await this.page.getByRole('option', { name: hotelName, exact: true }).click();
    await this.addInDialog.click();
    await expect(this.dialog).toBeHidden();
  }

  /** The row of the account with the e-mail, after the table was searched for it. */
  async findRow(email: string): Promise<Locator> {
    await this.search.fill(email);
    const row = this.page.getByRole('row').filter({ hasText: email });
    await expect(row).toHaveCount(1);
    return row;
  }

  /** Searches for the text and returns the rows that carry an e-mail of the table body. */
  async searchFor(text: string): Promise<void> {
    await this.search.fill(text);
  }

  /** Asserts the account's row shows the status. */
  async expectStatus(email: string, status: string): Promise<void> {
    const row = await this.findRow(email);
    await expect(row).toContainText(status);
  }

  /** Ticks the account's row. */
  async selectRow(email: string): Promise<void> {
    const row = await this.findRow(email);
    await row.getByRole('checkbox').check();
  }

  /** Asserts the account is not in the staff tab but is in the archive, and returns its row there. */
  async expectOnlyInArchive(email: string): Promise<Locator> {
    await this.searchFor(email);
    await expect(this.page.getByRole('row').filter({ hasText: email })).toHaveCount(0);
    await this.openTab(STAFF_TEXT.archiveTab);
    const row = await this.findRow(email);
    await expect(row).toContainText(STATUS_WORD[AccountStatus.Archived]);
    return row;
  }

  /** Ticks the row of the account the list shows now, without searching again. */
  async selectVisibleRow(email: string): Promise<void> {
    await this.page.getByRole('row').filter({ hasText: email }).getByRole('checkbox').check();
  }

  /** Presses the action of the selection bar and waits for its question. */
  async askFor(action: string): Promise<void> {
    await this.page.getByRole('button', { name: action, exact: true }).click();
    await expect(this.dialog).toBeVisible();
  }

  /** Selects the account, presses the action and confirms it in the question. */
  async changeStatus(email: string, action: string): Promise<void> {
    await this.selectRow(email);
    await this.askFor(action);
    await this.dialog.getByRole('button', { name: action, exact: true }).click();
    await expect(this.dialog).toBeHidden();
  }

  /** Chooses a status of the filter by its word. */
  async filterByStatus(status: string): Promise<void> {
    await chooseFromList(this.page, { field: STAFF_TEXT.statusFilter, option: status });
  }
}
