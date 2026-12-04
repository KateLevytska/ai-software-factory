import { expect, type Locator, type Page } from '@playwright/test';
import { SHELL_TEXT } from '../support/shell-texts.ts';

/** Where a click lands on the dimming mask of the drawer: its left edge, which the half-width panel leaves free. */
const MASK_POINT = { x: 10, y: 400 };
const WHEEL_DELTA_PX = 800;

/** The shell every page sits in, and the not-found page it wraps for an unknown address. */
export class ShellPage {
  readonly header: Locator;
  readonly footer: Locator;
  readonly main: Locator;
  readonly heading: Locator;
  readonly headerLogoLink: Locator;
  readonly footerLogoLink: Locator;
  readonly mainMenu: Locator;
  readonly signInLink: Locator;
  readonly openMenuButton: Locator;
  readonly closeMenuButton: Locator;
  readonly drawer: Locator;
  readonly menuDialogs: Locator;
  private menusBeforeOpening = 0;
  readonly homeLinkInPage: Locator;

  constructor(readonly page: Page) {
    this.header = page.getByRole('banner');
    this.footer = page.getByRole('contentinfo');
    this.main = page.getByRole('main');
    this.heading = page.getByRole('heading', { level: 1 });
    this.headerLogoLink = this.header.getByRole('link', { name: SHELL_TEXT.productName });
    this.footerLogoLink = this.footer.getByRole('link', { name: SHELL_TEXT.productName });
    this.mainMenu = page.getByRole('navigation', { name: SHELL_TEXT.mainMenu });
    this.signInLink = page.getByRole('link', { name: SHELL_TEXT.signIn });
    this.openMenuButton = this.header.getByRole('button', {
      name: SHELL_TEXT.openMenu,
      exact: true,
    });
    this.closeMenuButton = page.getByRole('button', { name: SHELL_TEXT.closeMenu });
    this.menuDialogs = page.getByRole('dialog', { name: SHELL_TEXT.menuDialog });
    this.drawer = this.menuDialogs.last();
    this.homeLinkInPage = this.main.getByRole('link', { name: SHELL_TEXT.home });
  }

  async open(route: string): Promise<void> {
    await this.page.goto(route);
    await expect(this.heading).toBeVisible();
  }

  /** Presses the menu button and waits until one more menu dialog is on the page than before: the gallery draws two of its own. */
  async openMenu(): Promise<void> {
    this.menusBeforeOpening = await this.menuDialogs.count();
    await this.openMenuButton.click();
    await expect(this.menuDialogs).toHaveCount(this.menusBeforeOpening + 1);
    await expect(this.drawer).toBeVisible();
  }

  async closeMenu(): Promise<void> {
    await this.closeMenuButton.click();
    await expect(this.menuDialogs).toHaveCount(this.menusBeforeOpening);
  }

  /** Clicks the dimming mask beside the drawer (nothing of the page is there to take the click). */
  async closeByClickingMask(): Promise<void> {
    await this.page.mouse.click(MASK_POINT.x, MASK_POINT.y);
  }

  /** Whether the keyboard focus is on an element of the opened menu. */
  async readFocusInside(): Promise<boolean> {
    return this.drawer.evaluate(menu => menu.contains(document.activeElement));
  }

  /** How far the page is scrolled now. */
  async readScrollY(): Promise<number> {
    return this.page.evaluate(() => window.scrollY);
  }

  /** Turns the mouse wheel over the page and returns once two frames have been drawn, so a scroll it caused is done. */
  async scrollByWheel(): Promise<void> {
    await this.page.mouse.move(MASK_POINT.x, MASK_POINT.y);
    await this.page.mouse.wheel(0, WHEEL_DELTA_PX);
    await this.page.evaluate(
      () =>
        new Promise<void>(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
  }
}
