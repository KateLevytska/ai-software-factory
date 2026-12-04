import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import {
  createTestUser,
  type AccountRole,
  type Made,
  type TestUser,
  type TestUserOptions,
} from '../support/accounts.ts';
import { createBrowserUserSession } from '../support/browser-session.ts';
import { USER_PANEL_TEXT } from '../support/menu-texts.ts';
import { ShellPage } from './shell.page.ts';
import { SignInPage } from './sign-in.page.ts';

/** What a test needs to make a user and put them into the browser. */
export interface HeaderVisit {
  api: APIRequestContext;
  made: Made;
}

/** The shell (its header, footer, menu and «Увійти» are ShellPage's) with the menu of a role and the user menu of a signed-in user. */
export class HeaderPage extends ShellPage {
  readonly navLinks: Locator;
  readonly userButton: Locator;
  readonly userMenu: Locator;
  readonly profileItem: Locator;
  readonly signOutItem: Locator;

  constructor(page: Page) {
    super(page);
    this.navLinks = this.mainMenu.getByRole('link');
    this.userButton = this.header.getByRole('button', { name: USER_PANEL_TEXT.trigger });
    this.userMenu = page.getByRole('menu');
    this.profileItem = this.userMenu.getByRole('menuitem', { name: USER_PANEL_TEXT.profile });
    this.signOutItem = this.userMenu.getByRole('menuitem', { name: USER_PANEL_TEXT.signOut });
  }

  /** Opens `route` as a visitor, or as a new user of `role` whose session the browser holds; waits for the header. */
  async openAs(visit: HeaderVisit, role: AccountRole | undefined, route: string): Promise<void> {
    if (role) await createBrowserUserSession({ page: this.page, ...visit }, role);
    await this.page.goto(route);
    await expect(this.header).toBeVisible();
  }

  /** Creates a user and signs them in through `/login` as a person does; returns the user. */
  async signInAs(visit: HeaderVisit, options: TestUserOptions): Promise<TestUser> {
    const user = await createTestUser(visit.api, visit.made, options);
    const signIn = new SignInPage(this.page);
    await signIn.open();
    await signIn.signIn(user);
    await signIn.waitToLeave();
    await expect(this.userButton).toBeVisible();
    return user;
  }

  async openUserMenu(): Promise<void> {
    await this.userButton.click();
    await expect(this.userMenu).toBeVisible();
  }

  /** Opens the user menu and presses «Вийти». */
  async signOut(): Promise<void> {
    await this.openUserMenu();
    await this.signOutItem.click();
  }

  /** The user menu's line `text`: exact for a string, a part of the line for a pattern. */
  locateMenuLine(text: string | RegExp): Locator {
    return this.userMenu.getByText(text, { exact: typeof text === 'string' });
  }

  /** The targets of the header's menu links, in order. */
  async readNavHrefs(): Promise<(string | null)[]> {
    return this.navLinks.evaluateAll(links => links.map(link => link.getAttribute('href')));
  }

  /** The words of the menu links the page marks as the current one (`aria-current="page"`). */
  async readCurrentItems(): Promise<string[]> {
    return this.navLinks.evaluateAll(links =>
      links
        .filter(link => link.getAttribute('aria-current') === 'page')
        .map(link => link.textContent?.trim() ?? '')
    );
  }
}
