import { expect, type Locator, type Page } from '@playwright/test';
import { DesignSystemPage } from './design-system.page.ts';
import { GallerySection } from '../support/design-system-texts.ts';
import { countRunningAnimations } from '../support/preloader-timing.ts';
import { MENU_TEXT, POPOVER_TEXT } from '../support/popover-texts.ts';

/** The menu, the popover and the bells of the gallery at /design-system (F-13). */
export class PopoversPage {
  /** The «Ще» button that opens the popup menu. */
  readonly menuTrigger: Locator;
  /** The menu that stands in its place (the first); a popup menu is drawn over the page, outside the section. */
  readonly inlineMenu: Locator;
  /** Every menu on the page, the popup one while it is open included. */
  readonly menus: Locator;
  readonly popoverTrigger: Locator;
  /** The popover panel: drawn over the page, so it is found on the page, not in its section. */
  readonly popover: Locator;
  private readonly gallery: DesignSystemPage;

  constructor(private readonly page: Page) {
    this.gallery = new DesignSystemPage(page);
    this.menuTrigger = this.locateSection(GallerySection.Menu).getByRole('button', {
      name: MENU_TEXT.trigger,
    });
    this.inlineMenu = this.locateSection(GallerySection.Menu).getByRole('menu', {
      name: MENU_TEXT.name,
    });
    this.menus = page.getByRole('menu', { name: MENU_TEXT.name });
    this.popoverTrigger = this.locateSection(GallerySection.Popover).getByRole('button', {
      name: POPOVER_TEXT.trigger,
    });
    this.popover = page.getByRole('dialog', { name: POPOVER_TEXT.name });
  }

  async open(): Promise<void> {
    await this.gallery.open();
  }

  locateSection(section: GallerySection): Locator {
    return this.gallery.locateSection(section);
  }

  locateVariantHeading(section: GallerySection, variant: string): Locator {
    return this.gallery.locateStateHeading(section, variant);
  }

  locateBell(name: string): Locator {
    return this.locateSection(GallerySection.NotificationBell).getByRole('button', {
      name,
      exact: true,
    });
  }

  async openMenuWithKeyboard(): Promise<void> {
    await this.menuTrigger.focus();
    await this.page.keyboard.press('Enter');
    await expect(this.menus).toHaveCount(2);
  }

  async openPopoverWithKeyboard(): Promise<void> {
    await this.popoverTrigger.focus();
    await this.page.keyboard.press('Enter');
    await expect(this.popover).toBeVisible();
  }

  /** Presses the page's title, away from every panel: a panel that may close does. */
  async closeByClickingOutside(): Promise<void> {
    await this.page.getByRole('heading', { level: 1 }).click();
  }

  /** Waits until the popover is not animating (the page has loops of its own), so that a panel the library is closing is gone or really stays. */
  async waitForPopoverToSettle(): Promise<void> {
    await expect.poll(() => countRunningAnimations(this.popover)).toBe(0);
  }
}
