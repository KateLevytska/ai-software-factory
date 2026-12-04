import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { AccountRole, type Session } from '../support/accounts.ts';
import { readEmailChangeCode } from '../support/profile.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { CLOSE_NAME, DIALOG_CANCEL } from '../support/dialog-texts.ts';
import { EMAIL_CHANGE_TEXT } from '../support/email-change-texts.ts';
import { AppRoute } from '../support/routes.ts';
import { CodeStepPage } from './code-step.page.ts';
import type { HeaderPage, HeaderVisit } from './header.page.ts';

/** The e-mail row of the profile `/profile` and the dialog that changes it: the new address, then the code sent to it. */
export class EmailChangePage {
  readonly rowButton: Locator;
  readonly dialog: Locator;
  readonly email: Locator;
  readonly send: Locator;
  readonly confirm: Locator;
  readonly cancel: Locator;
  readonly close: Locator;
  readonly codeHeading: Locator;
  readonly toast: Locator;
  readonly codeStep: CodeStepPage;

  constructor(private readonly page: Page) {
    this.rowButton = page.getByRole('button', { name: EMAIL_CHANGE_TEXT.rowButton });
    this.dialog = page.getByRole('dialog');
    this.email = this.dialog.getByRole('textbox', { name: EMAIL_CHANGE_TEXT.emailLabel });
    this.send = this.dialog.getByRole('button', { name: EMAIL_CHANGE_TEXT.send });
    this.confirm = this.dialog.getByRole('button', { name: EMAIL_CHANGE_TEXT.confirm });
    this.cancel = this.dialog.getByRole('button', { name: DIALOG_CANCEL });
    this.close = this.dialog.getByRole('button', { name: CLOSE_NAME });
    this.codeHeading = this.dialog.getByRole('heading', { name: EMAIL_CHANGE_TEXT.codeTitle });
    this.toast = page.getByRole('status').filter({ hasText: EMAIL_CHANGE_TEXT.toastTitle });
    this.codeStep = new CodeStepPage(page);
  }

  /** Creates a customer, puts their session into the browser and opens their profile; returns the session. */
  async openAsCustomer(visit: HeaderVisit): Promise<Session> {
    const session = await createBrowserUserSession(
      { page: this.page, ...visit },
      AccountRole.Customer
    );
    await this.page.goto(AppRoute.Profile);
    await expect(this.rowButton).toBeVisible();
    return session;
  }

  /** The profile's own line with the e-mail `address` (the page, not the dialog or the header). */
  locateProfileEmail(address: string): Locator {
    return this.page.getByRole('main').getByText(address);
  }

  /** Presses the e-mail row's button and waits until the dialog's first step is open. */
  async open(): Promise<void> {
    await this.rowButton.click();
    await expect(this.email).toBeVisible();
  }

  /** Types the new address as a person does and leaves the field. */
  async enterEmail(address: string): Promise<void> {
    await this.email.fill(address);
    await this.email.blur();
  }

  /** Opens the dialog, sends the address and waits until the code step has replaced the first one. */
  async sendNewEmail(address: string): Promise<void> {
    await this.open();
    await this.enterEmail(address);
    await expect(this.send).toBeEnabled();
    await this.send.click();
    await expect(this.codeHeading).toBeVisible();
  }

  /** Changes the e-mail to `address` as a person does: the dialog, the code the mailer wrote to it, the code step. */
  async changeTo(api: APIRequestContext, address: string): Promise<void> {
    await this.sendNewEmail(address);
    await this.enterCode(await readEmailChangeCode(api, address));
  }

  /** Asserts the profile and the user menu (opened here) show `former` and not `attempted`, and no toast announced a change. */
  async expectEmailUnchanged(
    header: HeaderPage,
    emails: { former: string; attempted: string }
  ): Promise<void> {
    await header.openUserMenu();
    await expect(this.locateProfileEmail(emails.former)).toBeVisible();
    await expect(this.locateProfileEmail(emails.attempted)).toHaveCount(0);
    await expect(header.locateMenuLine(emails.former)).toBeVisible();
    await expect(header.locateMenuLine(emails.attempted)).toHaveCount(0);
    await expect(this.toast).toHaveCount(0);
  }

  /** Types the code and presses «Змінити» once it is enabled. */
  async enterCode(code: string): Promise<void> {
    await this.codeStep.typeCode(code);
    await expect(this.confirm).toBeEnabled();
    await this.confirm.click();
  }
}
